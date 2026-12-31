"use server";

import { refresh } from "next/cache";
import { getGymProfile } from "@/lib/data/gym";
import { showOnWebsite } from "@/lib/data/website";
import { getSupabase, getUser } from "@/lib/supabase/server";

type Order = { key: string; order_id: string; amount: number; plan_name: string };
export type StartedPayment = Order & { email: string; phone: string };
export type PaymentResult = "paid" | "waiting" | "refunded" | "unknown";

const problems: Record<string, string> = {
  PAYMENTS_OFF: "Paying here isn't switched on yet. Ask us on WhatsApp and we'll help you.",
  ALREADY_BOUGHT: "Your website is already paid for. Reload this page.",
  PLAN_ENDED: "Your GymScribe plan has ended. Renew it first, then buy your website.",
  YEARLY_NEEDED: "The website is for gyms on the 12-month plan. Reload this page to see the price with 12 months.",
  YEARLY_ALREADY: "You already have the 12-month plan, so you only pay for the website. Reload this page to see the new price.",
  PLAN_NOT_FOUND: "That plan is no longer available. Reload the page and choose another one.",
  TOO_MANY_TRIES: "You've started a lot of payments in the last hour. Try again later, or ask us on WhatsApp.",
};

/** What is being paid for. The price is decided by our server. */
export type PayFor = { plan_id: string } | { product: "website" | "both" };

export async function startPayment(item: PayFor): Promise<{ error: string } | StartedPayment> {
  const [supabase, user, gym] = await Promise.all([getSupabase(), getUser(), getGymProfile()]);
  const { data, error } = await supabase.functions.invoke<Order>("razorpay", { body: { ...item, action: "order" } });
  if (error || !data) {
    const code = await (error?.context as Response | undefined)?.json?.().then((b) => b?.error, () => undefined);
    return { error: problems[code] ?? "Couldn't start the payment. You haven't been charged. Try again." };
  }
  return { ...data, email: user?.email ?? "", phone: gym.phone.replace(/\D/g, "").slice(-10) };
}

/** Asks our server, which asks Razorpay. The browser's word is never enough. */
export async function checkPayment(orderId: string): Promise<PaymentResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.functions.invoke<{ result: PaymentResult }>("razorpay", {
    body: { action: "confirm", order_id: orderId },
  });
  if (error || !data) return "waiting";
  if (data.result === "paid") {
    await showOnWebsite();
    refresh();
  }
  return data.result;
}
