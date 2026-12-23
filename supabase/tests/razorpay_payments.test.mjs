// Runs the real migration and the real razorpay function against a throwaway in-memory Postgres
// (PGlite) and a pretend Razorpay. Never touches the live database or moves money.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { after, afterEach, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

globalThis.WebSocket ??= class {};
const here = createRequire(import.meta.url);
const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const { createClient } = here("@supabase/supabase-js");
const ts = here("typescript");
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

// The live tables, rules and trigger that payments depend on (copied 23 Dec 2026).
const LIVE = `set timezone = 'Asia/Kolkata';
  create role anon; create role authenticated; create role service_role bypassrls;
  create table gym_profiles (id uuid primary key default gen_random_uuid(), user_id uuid not null, subscription_tier text default 'Trial',
    subscription_start_date date, subscription_expiry_date date);
  create table subscription_plans (id uuid primary key default gen_random_uuid(), plan_name text, plan_type text, duration_days int, price numeric, is_active boolean default true);
  create table platform_payments (id uuid primary key default gen_random_uuid(), gym_profile_id uuid not null references gym_profiles(id) on delete cascade,
    plan_id uuid references subscription_plans(id), amount numeric not null, payment_date date not null default current_date, payment_method text,
    transaction_id text, status text default 'Completed' check (status in ('Completed','Pending','Failed')), created_at timestamptz default now());
  create function apply_platform_payment() returns trigger language plpgsql security definer set search_path = '' as $f$
  declare p_days integer; p_type text;
  begin
    if new.status = 'Completed' and (tg_op = 'INSERT' or old.status is distinct from 'Completed') and new.plan_id is not null then
      select duration_days, plan_type into p_days, p_type from public.subscription_plans where id = new.plan_id;
      if p_days is not null then
        update public.gym_profiles set subscription_tier = p_type,
          subscription_start_date = case when subscription_expiry_date is null or subscription_expiry_date < current_date then current_date else subscription_start_date end,
          subscription_expiry_date = greatest(coalesce(subscription_expiry_date, current_date), current_date) + p_days
        where id = new.gym_profile_id;
      end if;
    end if;
    return new;
  end $f$;
  create trigger t after insert or update of status on platform_payments for each row execute function apply_platform_payment();
  insert into subscription_plans (plan_name, plan_type, duration_days, price, is_active) values
    ('3 Months','Quarterly',90,1199,true), ('12 Months','Yearly',365,4000,true), ('Old','Old',30,1,false);`;

const SECRET = "webhook-secret";
let db, server, handler, base;
let env, bank, down;
const one = async (sql, args) => Object.values((await db.query(sql, args)).rows[0])[0];
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** A small PostgREST, sign-in service and Razorpay in one. */
async function answer(req, raw) {
  const url = new URL(req.url, "http://x");
  const body = raw ? JSON.parse(raw) : undefined;
  if (url.pathname === "/auth/v1/user") {
    const id = /^Bearer user-(\d+)$/.exec(req.headers.authorization)?.[1];
    return id ? [200, { id: uuid(id), aud: "authenticated" }] : [401, { message: "bad token" }];
  }
  if (url.pathname.startsWith("/razorpay")) {
    if (down) return [503, {}];
    if (req.headers.authorization !== `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:key-secret`)}`) return [401, {}];
    if (req.method === "POST") {
      const id = `order_${bank.size + 1}`;
      bank.set(id, { ...body, payments: [] });
      return [200, { id, ...body }];
    }
    return [200, { items: bank.get(url.pathname.split("/")[3]).payments }];
  }
  const name = url.pathname.split("/").pop();
  try {
    if (url.pathname.includes("/rpc/")) {
      const keys = Object.keys(body);
      return [200, await one(`select ${name}(${keys.map((k, i) => `${k} => $${i + 1}`)})`, Object.values(body))];
    }
    if (req.method === "POST") {
      const keys = Object.keys(body);
      await db.query(`insert into ${name} (${keys}) values (${keys.map((_, i) => `$${i + 1}`)})`, Object.values(body));
      return [201, null];
    }
    const args = [];
    const where = [...url.searchParams].filter(([k]) => k !== "select" && k !== "limit").map(([k, v]) => {
      const [op, ...value] = v.split(".");
      args.push(value.join("."));
      return `${k}::text ${{ eq: "=", gte: ">=" }[op]} $${args.length}`;
    });
    const { rows } = await db.query(`select ${url.searchParams.get("select") ?? "*"} from ${name} where ${where.join(" and ") || "true"}`.replace("created_at::text >= $", "created_at >= $"), args);
    return [200, rows, { "content-range": `0-0/${rows.length}` }];
  } catch (error) {
    return [400, { message: error.message, code: error.code }];
  }
}

before(async () => {
  server = createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    const [status, value, headers] = await answer(req, raw);
    res.writeHead(status, { "content-type": "application/json", ...headers }).end(value === null || req.method === "HEAD" ? "" : JSON.stringify(value));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${server.address().port}`;
  const code = ts.transpile(read("../functions/razorpay/index.ts"), { target: "ES2022", module: "ESNext" }).replace(/^import .*supabase-js.*$/m, "");
  env = { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: "service", RAZORPAY_API_URL: `${base}/razorpay` };
  new Function("Deno", "createClient", "console", code)({ env: { get: (k) => env[k] }, serve: (f) => (handler = f) }, createClient, { error() {} });
});
after(() => server.close());
afterEach(() => db.close()); // each one holds a lot of memory

let gym, plan;
beforeEach(async () => {
  db = new PGlite();
  await db.exec(LIVE);
  await db.exec(read("../migrations/20261223020000_razorpay_payments.sql"));
  Object.assign(env, { RAZORPAY_KEY_ID: "rzp_live_x", RAZORPAY_KEY_SECRET: "key-secret", RAZORPAY_WEBHOOK_SECRET: SECRET, RAZORPAY_TEST_GYMS: "" });
  bank = new Map();
  down = false;
  gym = await addGym(1, 20);
  plan = await one("select id from subscription_plans where duration_days = 90");
});
const addGym = (user, left) => one("insert into gym_profiles (user_id, subscription_start_date, subscription_expiry_date) values ($1, current_date - 20, current_date + $2::int) returning id", [uuid(user), left]);
const left = (id = gym) => one("select subscription_expiry_date - current_date from gym_profiles where id = $1", [id]);
const paidRows = () => one("select count(*)::int from platform_payments where status = 'Completed'");

async function call(body, user = 1, headers = {}) {
  const res = await handler(new Request("http://f/razorpay", {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { ...(user ? { Authorization: `Bearer user-${user}` } : {}), ...headers },
  }));
  return { status: res.status, ...(await res.json()) };
}
const order = async (user = 1, plan_id = plan) => (await call({ action: "order", plan_id }, user)).order_id;
function pay(id, change = {}) {
  const payment = { id: `pay_${id}`, order_id: id, amount: bank.get(id).amount, currency: "INR", status: "captured", amount_refunded: 0, ...change };
  bank.get(id).payments.push(payment);
  return payment;
}
function webhook(event, payment, secret = SECRET) {
  const raw = JSON.stringify({ event, payload: { payment: { entity: payment } } });
  return call(raw, 0, { "x-razorpay-signature": createHmac("sha256", secret).update(raw).digest("hex") });
}

test("paying adds the plan after the days already left", async () => {
  const started = await call({ action: "order", plan_id: plan, amount: 1, price: 1 });
  assert.deepEqual([started.key, started.amount, started.plan_name], ["rzp_live_x", 119900, "3 Months"]);
  assert.equal(bank.get(started.order_id).amount, 119900, "price comes from the database, not the browser");
  assert.equal((await call({ action: "confirm", order_id: started.order_id })).result, "waiting");
  assert.equal(await left(), 20, "nothing is added before the money arrives");
  pay(started.order_id);
  assert.equal((await call({ action: "confirm", order_id: started.order_id })).result, "paid");
  assert.equal(await left(), 110);
  const { rows: [row] } = await db.query("select amount::int, payment_method, transaction_id, status from platform_payments");
  assert.deepEqual(row, { amount: 1199, payment_method: "Razorpay", transaction_id: `pay_${started.order_id}`, status: "Completed" });
});

test("a gym whose plan has ended starts again today", async () => {
  const ended = await addGym(2, -30);
  const id = await order(2);
  pay(id);
  await call({ action: "confirm", order_id: id }, 2);
  assert.equal(await left(ended), 90);
  assert.equal(await one("select (subscription_start_date = current_date)::text from gym_profiles where id = $1", [ended]), "true");
});

test("counted once, however often it is reported", async () => {
  const id = await order();
  const p = pay(id);
  const answers = await Promise.all([webhook("order.paid", p), call({ action: "confirm", order_id: id }), webhook("payment.captured", p), webhook("order.paid", p)]);
  assert.ok(answers.every((a) => a.status === 200 && a.result === "paid"), JSON.stringify(answers));
  assert.equal(await left(), 110);
  assert.equal(await paidRows(), 1);
});

test("browser closed: Razorpay's message alone is enough, and two real purchases both count", async () => {
  for (let i = 0; i < 2; i++) { const id = await order(); assert.equal((await webhook("order.paid", pay(id))).result, "paid"); }
  assert.equal(await left(), 200);
});

test("authorised, failed, wrong amount and wrong currency are never counted", async () => {
  for (const change of [{ status: "authorized" }, { status: "failed" }, { status: "created" }]) {
    const id = await order();
    assert.equal((await webhook("payment.captured", { ...pay(id, change), status: "captured" })).result, "waiting", "the message is not trusted");
  }
  for (const change of [{ amount: 100 }, { currency: "USD" }]) {
    const id = await order();
    assert.equal((await webhook("order.paid", pay(id, change))).status, 500);
  }
  assert.equal(await left(), 20);
  assert.equal(await paidRows(), 0);
});

test("a failed try followed by a good one counts", async () => {
  const id = await order();
  pay(id, { id: "pay_bad", status: "failed" });
  assert.equal((await webhook("order.paid", pay(id))).result, "paid");
  assert.equal(await left(), 110);
});

test("forged, unsigned and unknown messages change nothing", async () => {
  const id = await order();
  const p = pay(id);
  assert.equal((await webhook("order.paid", p, "wrong")).status, 401);
  assert.equal((await call(JSON.stringify({ event: "order.paid", payload: { payment: { entity: p } } }), 0, { "x-razorpay-signature": "" })).status, 401);
  env.RAZORPAY_WEBHOOK_SECRET = "";
  assert.equal((await webhook("order.paid", p, "x")).status, 401, "no secret set");
  env.RAZORPAY_WEBHOOK_SECRET = SECRET;
  assert.deepEqual(await webhook("order.paid", { ...p, order_id: "order_from_another_app" }), { status: 200, result: "unknown" });
  assert.equal((await webhook("payment.failed", p)).result, "IGNORED");
  assert.equal(await left(), 20);
});

test("signed-out people and other gyms get nowhere", async () => {
  await addGym(2, 5);
  const id = await order();
  pay(id);
  for (const body of [{ action: "order", plan_id: plan }, { action: "confirm", order_id: id }]) assert.equal((await call(body, 0)).status, 401);
  assert.equal((await call({ action: "confirm", order_id: id }, 2)).result, "unknown");
  assert.equal(await left(), 20);
  assert.equal((await call({ action: "order", plan_id: plan }, 9)).error, "NO_GYM_PROFILE");
  for (const [body, status] of [["not json", 400], ["null", 400], [{ action: "nope" }, 400]]) assert.equal((await call(body)).status, status);
  const old = await one("select id from subscription_plans where not is_active");
  for (const bad of [old, uuid(77), undefined]) assert.equal((await call({ action: "order", plan_id: bad })).error, "PLAN_NOT_FOUND");
});

test("test cards work only for the gyms named for testing", async () => {
  env.RAZORPAY_KEY_ID = "rzp_test_x";
  assert.equal((await call({ action: "order", plan_id: plan })).error, "PAYMENTS_OFF");
  env.RAZORPAY_TEST_GYMS = `${uuid(5)}, ${gym}`;
  assert.ok(await order());
  env.RAZORPAY_KEY_ID = "";
  assert.equal((await call({ action: "order", plan_id: plan })).error, "PAYMENTS_OFF");
});

test("Razorpay being down loses nothing", async () => {
  const id = await order();
  const p = pay(id);
  down = true;
  assert.equal((await call({ action: "order", plan_id: plan })).status, 500);
  assert.equal((await webhook("order.paid", p)).status, 500, "so Razorpay tries again");
  assert.equal(await left(), 20);
  down = false;
  assert.equal((await webhook("order.paid", p)).result, "paid");
  assert.equal(await left(), 110);
});

test("at most 20 started payments an hour", async () => {
  for (let i = 0; i < 20; i++) assert.ok(await order());
  assert.equal((await call({ action: "order", plan_id: plan })).error, "TOO_MANY_TRIES");
  await db.query("update razorpay_orders set created_at = now() - interval '61 minutes'");
  assert.ok(await order());
});

test("a full refund takes back only that plan's days, once", async () => {
  const id = await order();
  const p = pay(id);
  await webhook("order.paid", p);
  assert.equal((await webhook("refund.processed", { ...p, amount_refunded: 500 })).result, "IGNORED", "part refund");
  assert.equal((await webhook("refund.processed", { ...p, id: "pay_other", amount_refunded: p.amount })).result, "OTHER_PAYMENT");
  assert.equal(await left(), 110);
  for (const result of ["REFUNDED", "ALREADY_REFUNDED"]) {
    assert.equal((await webhook("refund.processed", { ...p, amount_refunded: p.amount })).result, result);
    assert.equal(await left(), 20);
  }
  assert.equal((await webhook("order.paid", p)).result, "refunded", "a late message can't bring it back");
  assert.equal(await left(), 20);
  assert.equal(await paidRows(), 0);
});

test("a refund that arrives before the payment message is never counted", async () => {
  const id = await order();
  const p = pay(id, { status: "refunded", amount_refunded: 119900 });
  assert.equal((await webhook("refund.processed", p)).result, "NOT_COUNTED");
  assert.equal((await webhook("payment.captured", { ...p, status: "captured" })).result, "waiting");
  assert.equal(await left(), 20);
});

test("owners can't touch the payment records or call the functions", async () => {
  for (const role of ["anon", "authenticated"]) {
    for (const right of ["select", "insert", "update", "delete"]) assert.equal(await one(`select has_table_privilege('${role}', 'razorpay_orders', '${right}')`), false);
    for (const f of ["record_razorpay_payment(text,text,integer,text)", "record_razorpay_refund(text,text)"]) assert.equal(await one(`select has_function_privilege('${role}', '${f}', 'execute')`), false);
  }
  assert.equal(await one("select has_function_privilege('service_role', 'record_razorpay_payment(text,text,integer,text)', 'execute')"), true);
});
