// Payments for GymScribe itself, taken with Razorpay. Deploy with verify_jwt off: Razorpay's own
// messages carry no login, so this function checks every caller itself.
//
//   Signed-in owner  { action: "order", plan_id }     -> starts a payment
//   Signed-in owner  { action: "confirm", order_id }  -> asks Razorpay whether it was paid
//   Razorpay         webhook, proven by its signature -> same result if the browser was closed
//
// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, and while testing
// RAZORPAY_TEST_GYMS (gym ids, separated by commas).
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (name: string) => Deno.env.get(name) ?? "";
const API = env("RAZORPAY_API_URL") || "https://api.razorpay.com/v1";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fail = (error: string, status: number) => json({ error }, status);

async function razorpay(path: string, body?: unknown) {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${btoa(`${env("RAZORPAY_KEY_ID")}:${env("RAZORPAY_KEY_SECRET")}`)}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Razorpay ${path} answered ${res.status}`);
  return await res.json();
}

type Payment = { id: string; order_id: string; amount: number; currency: string; status: string; amount_refunded?: number };

/**
 * Asks Razorpay how an order stands now and counts it if it was paid. Neither the browser nor an old,
 * late message has to be trusted. gymId limits it to that gym's own orders.
 */
async function settle(orderId: string, gymId?: string): Promise<"unknown" | "waiting" | "paid" | "refunded"> {
  let query = db.from("razorpay_orders").select("status").eq("order_id", orderId);
  if (gymId) query = query.eq("gym_profile_id", gymId);
  const { data: order, error } = await query.maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return "unknown";
  if (order.status !== "created") return order.status;

  const { items } = await razorpay(`/orders/${encodeURIComponent(orderId)}/payments`) as { items: Payment[] };
  const paid = items.find((p) => p.status === "captured" && p.order_id === orderId);
  if (!paid) return "waiting";
  const { data, error: failed } = await db.rpc("record_razorpay_payment", {
    p_order_id: orderId, p_payment_id: paid.id, p_amount_paise: paid.amount, p_currency: paid.currency,
  });
  if (failed) throw new Error(failed.message);
  return data === "REFUNDED" ? "refunded" : "paid";
}

async function signedByRazorpay(raw: string, signature: string) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, Uint8Array.from(signature.match(/../g)!, (h) => parseInt(h, 16)), text.encode(raw));
}

async function webhook(raw: string, signature: string) {
  if (!(await signedByRazorpay(raw, signature))) return fail("BAD_SIGNATURE", 401);
  const { event, payload } = JSON.parse(raw);
  const payment: Payment | undefined = payload?.payment?.entity;
  if (!payment?.order_id) return json({ result: "IGNORED" });

  if (event === "order.paid" || event === "payment.captured") return json({ result: await settle(payment.order_id) });
  if (event === "refund.processed" && (payment.amount_refunded ?? 0) >= payment.amount) {
    const { data, error } = await db.rpc("record_razorpay_refund", { p_order_id: payment.order_id, p_payment_id: payment.id });
    if (error) throw new Error(error.message);
    return json({ result: data });
  }
  return json({ result: "IGNORED" });
}

async function startOrder(gymId: string, planId: unknown) {
  const keyId = env("RAZORPAY_KEY_ID");
  if (!keyId || !env("RAZORPAY_KEY_SECRET")) return fail("PAYMENTS_OFF", 503);
  // Test cards cost nothing, so with test keys only the gyms named here may pay.
  const testGyms = env("RAZORPAY_TEST_GYMS").split(",").map((id) => id.trim());
  if (!keyId.startsWith("rzp_live_") && !testGyms.includes(gymId)) return fail("PAYMENTS_OFF", 503);

  // The price comes from our database, never from the browser.
  const { data: plan } = await db.from("subscription_plans").select("id, plan_name, price, duration_days")
    .eq("id", String(planId)).eq("is_active", true).maybeSingle();
  if (!plan) return fail("PLAN_NOT_FOUND", 404);

  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error: countError } = await db.from("razorpay_orders").select("order_id", { count: "exact", head: true })
    .eq("gym_profile_id", gymId).gte("created_at", hourAgo);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) >= 20) return fail("TOO_MANY_TRIES", 429);

  const amount = Math.round(Number(plan.price) * 100);
  const order = await razorpay("/orders", { amount, currency: "INR", notes: { plan: plan.plan_name, gym_id: gymId } });
  const { error } = await db.from("razorpay_orders").insert({
    order_id: order.id, gym_profile_id: gymId, plan_id: plan.id, duration_days: plan.duration_days, amount_paise: amount,
  });
  if (error) throw new Error(error.message);
  return json({ key: keyId, order_id: order.id, amount, plan_name: plan.plan_name });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail("METHOD_NOT_ALLOWED", 405);
  try {
    const raw = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    if (signature !== null) return await webhook(raw, signature);

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data } = token ? await db.auth.getUser(token) : { data: null };
    if (!data?.user) return fail("UNAUTHORIZED", 401);
    const { data: gym } = await db.from("gym_profiles").select("id").eq("user_id", data.user.id).maybeSingle();
    if (!gym) return fail("NO_GYM_PROFILE", 404);

    let body: Record<string, unknown>;
    try { body = JSON.parse(raw) ?? {}; } catch { return fail("INVALID_BODY", 400); }
    if (body.action === "order") return await startOrder(gym.id, body.plan_id);
    if (body.action === "confirm") return json({ result: await settle(String(body.order_id), gym.id) });
    return fail("INVALID_BODY", 400);
  } catch (error) {
    // Not a 2xx, so Razorpay sends its message again later.
    console.error("razorpay", (error as Error).message);
    return fail("SERVER_ERROR", 500);
  }
});
