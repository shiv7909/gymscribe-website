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
  create schema auth; create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
  grant usage on schema auth, public to anon, authenticated; grant select on gym_profiles to authenticated;
  alter table gym_profiles add gym_name text default 'Balaji Power Gym', add phone text default '9000000000', add address text, add city text;
  create table gym_membership_plans (id uuid primary key default gen_random_uuid(), gym_profile_id uuid references gym_profiles(id) on delete cascade, plan_name text, duration_months int, price numeric, description text, is_active boolean default true);
  create schema storage; grant usage on schema storage to authenticated; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
  create function storage_path_is_mine(p_name text) returns boolean language sql stable set search_path = '' as $f$ select exists (select 1 from public.gym_profiles gp where gp.user_id = auth.uid() and split_part(p_name, '/', 1) in (gp.id::text, gp.user_id::text)) $f$;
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
    ('3 Months','Quarterly',90,1199,true), ('6 Months','HalfYearly',180,2099,true), ('12 Months','Yearly',365,4000,true), ('Old','Old',30,1,false);`;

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
      return `${k}::text ${{ eq: "=", neq: "<>", gte: ">=" }[op]} $${args.length}`;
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
  await db.exec(read("../migrations/20261223040000_gym_websites.sql"));
  await db.exec(read("../migrations/20261229020000_more_website_templates.sql"));
  await db.exec(read("../migrations/20261231000000_website_with_any_paid_plan.sql"));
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

// ------------------------------------------------------------------ buying the gym website
/** Runs SQL the way a signed-in owner (or a visitor, with no user) would. */
async function as(user, sql, args) {
  await db.exec(`set test.uid = '${user ? uuid(user) : ""}'; set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query(sql, args)).rows; } finally { await db.exec("reset role; reset test.uid"); }
}
const save = async (user, slug, { template = "iron", color = 0, content = null } = {}) =>
  (await as(user, "select save_my_website($1, $2, $3, $4) r", [template, color, slug, content && JSON.stringify(content)]))[0].r;
const visit = async (slug) => (await as(0, "select get_gym_website($1) r", [slug]))[0].r;
const buy = (product, user = 1) => call({ action: "order", product, amount: 1 }, user);
/** Buying as a 12-month member. */
async function website(user = 1) {
  await db.query("insert into yearly_members select id, current_date + 300 from gym_profiles where user_id = $1 on conflict do nothing", [uuid(user)]);
  return buy("website", user);
}
const offer = async (user = 1) => (await as(user, "select get_my_website_offer() r"))[0].r;
const yearlyPlan = () => one("select id from subscription_plans where duration_days = 365");

test("website: paying ₹4,999 opens it at the chosen address and leaves the plan alone", async () => {
  await db.query("insert into gym_membership_plans (gym_profile_id, plan_name, duration_months, price, is_active) values ($1, '3 Months', 3, 4000, true), ($1, '1 Month', 1, 1500, true), ($1, 'Old', 1, 1, false)", [gym]);
  assert.deepEqual(await save(1, "balajipower", { template: "pulse", color: 2, content: { intro: "Hi" } }), { slug: "balajipower", live: false });
  assert.equal(await visit("balajipower"), null, "not public before paying");
  const started = await website();
  assert.deepEqual([started.amount, started.plan_name], [499900, "Gym website"]);
  assert.equal((await webhook("order.paid", pay(started.order_id))).result, "paid");
  const seen = await visit("balajipower");
  assert.deepEqual([seen.gym_name, seen.template, seen.color, seen.content.intro, seen.plans.map((p) => p.plan_name)], ["Balaji Power Gym", "pulse", 2, "Hi", ["1 Month", "3 Months"]]);
  assert.deepEqual(Object.keys(seen).sort(), ["address", "city", "color", "content", "folder", "gym_name", "phone", "plans", "slug", "template"], "nothing private is shown");
  assert.equal(await left(), 20, "no plan days added");
  assert.equal(await paidRows(), 0);
  assert.equal((await website()).error, "ALREADY_BOUGHT");
});

test("website: two windows share one order, so it can't be paid for twice", async () => {
  await save(1, "balajipower");
  const [a, b] = [await website(), await website()];
  assert.equal(a.order_id, b.order_id);
  pay(a.order_id);
  assert.equal((await website()).error, "ALREADY_BOUGHT", "a payment nobody reported yet is found first");
  assert.ok(await visit("balajipower"));
});

test("website: two gyms paying for the same name both get a working address", async () => {
  await addGym(2, 30);
  await save(1, "powergym"); await save(2, "powergym");
  for (const user of [2, 1]) await webhook("order.paid", pay((await website(user)).order_id));
  assert.equal((await visit("powergym")).folder, await one("select id from gym_profiles where user_id = $1", [uuid(2)]));
  assert.equal((await visit("powergym-2")).folder, gym);
  await addGym(3, 30);
  await assert.rejects(save(3, "powergym"), /ADDRESS_TAKEN/);
});

test("website: works even if nothing was chosen first", async () => {
  await webhook("order.paid", pay((await website()).order_id));
  assert.equal((await visit("balajipowergym")).template, "iron");
  const odd = await addGym(2, 30); await db.query("update gym_profiles set gym_name = 'जिम' where id = $1", [odd]);
  await webhook("order.paid", pay((await website(2)).order_id));
  assert.equal((await visit(`gym-${odd.slice(0, 8)}`)).folder, odd);
});

test("website: goes off 7 days after the plan ends, and comes back on renewal", async () => {
  await save(1, "balajipower"); await webhook("order.paid", pay((await website()).order_id));
  const ends = (days) => db.query("update gym_profiles set subscription_expiry_date = current_date + $1::int", [days]);
  await ends(-7); assert.equal((await visit("balajipower")).slug, "balajipower");
  await ends(-8); assert.deepEqual(await visit("balajipower"), { off: true, gym_name: "Balaji Power Gym" });
  await assert.rejects(save(1, "balajipower"), /SUBSCRIPTION_EXPIRED/);
  const id = await order(); await webhook("order.paid", pay(id));
  assert.equal((await visit("balajipower")).slug, "balajipower");
});

test("website: any paid plan can buy it alone, a month into the plan too, but not the free trial", async () => {
  assert.equal((await offer()).yearly, false);
  assert.equal((await buy("website")).error, "YEARLY_NEEDED", "free trial");
  for (const [user, days] of [[2, 90], [3, 180], [4, 365]]) {
    const id = await addGym(user, -1);
    await webhook("order.paid", pay(await order(user, await one("select id from subscription_plans where duration_days = $1", [days]))));
    // A month later
    await db.query("update yearly_members set until = until - 30 where gym_profile_id = $1", [id]);
    await db.query("update gym_profiles set subscription_expiry_date = subscription_expiry_date - 30 where id = $1", [id]);
    assert.equal((await offer(user)).yearly, true, `${days} days`);
    assert.equal((await buy("both", user)).error, "YEARLY_ALREADY");
    const bought = await buy("website", user);
    assert.equal(bought.amount, 499900);
    await webhook("order.paid", pay(bought.order_id));
    assert.equal(await left(id), days - 30, "the plan itself doesn't change");
    const slug = await one("select slug from gym_websites where gym_profile_id = $1", [id]);
    assert.equal((await visit(slug)).folder, id);
    // On for 7 days after the plan's last day, off on the 8th
    const ended = (ago) => db.query("update gym_profiles set subscription_expiry_date = current_date - $2::int where id = $1", [id, ago]);
    await ended(7); assert.equal((await visit(slug)).folder, id);
    await ended(8); assert.equal((await visit(slug)).off, true);
    await webhook("order.paid", pay(await order(user)));
    assert.equal((await visit(slug)).folder, id, "back after renewing, without paying for it again");
  }
});

test("website: a paid plan that has run out doesn't count", async () => {
  await webhook("order.paid", pay(await order()));
  assert.equal(await one("select until - current_date from yearly_members"), 110);
  await db.exec("update yearly_members set until = current_date - 1");
  assert.equal((await offer()).yearly, false);
});

test("website: 12 months and the website in one payment, and one refund takes both back", async () => {
  await save(1, "balajipower");
  const [a, b] = [await buy("both"), await buy("both")];
  assert.deepEqual([a.amount, a.order_id], [899900, b.order_id]);
  const p = pay(a.order_id); await webhook("order.paid", p); await webhook("payment.captured", p);
  assert.ok(await visit("balajipower"));
  assert.deepEqual([await left(), await paidRows(), await one("select amount::int from platform_payments"), (await offer()).yearly], [385, 1, 4000, true]);
  assert.equal((await buy("both")).error, "ALREADY_BOUGHT");
  await webhook("refund.processed", { ...p, amount_refunded: p.amount });
  assert.deepEqual([await visit("balajipower"), await left(), await paidRows(), (await offer()).yearly], [null, 20, 0, false]);
});

test("website: refunding a plan takes the right away, unless another plan is still paid for", async () => {
  const first = pay(await order()); await webhook("order.paid", first);
  const second = pay(await order(1, await yearlyPlan())); await webhook("order.paid", second);
  await webhook("refund.processed", { ...second, amount_refunded: second.amount });
  assert.deepEqual([(await offer()).yearly, await one("select until - current_date from yearly_members")], [true, 110]);
  await webhook("refund.processed", { ...first, amount_refunded: first.amount });
  assert.deepEqual([(await offer()).yearly, await left()], [false, 20], "only free days are left");
  await webhook("order.paid", pay(await order()));
  assert.equal((await offer()).yearly, true);
});

test("website: gyms already on a paid plan, or given longer, count from the first day", async () => {
  const fresh = new PGlite();
  await fresh.exec(LIVE); await fresh.exec(read("../migrations/20261223020000_razorpay_payments.sql"));
  await fresh.exec(`insert into gym_profiles (user_id, gym_name, subscription_tier, subscription_expiry_date) values
    ('${uuid(1)}', 'year', 'Yearly', current_date + 30), ('${uuid(2)}', 'gift', 'Trial', current_date + 9000), ('${uuid(3)}', 'trial', 'Trial', current_date + 7),
    ('${uuid(4)}', 'over', 'Yearly', current_date - 1), ('${uuid(5)}', 'short', 'Quarterly', current_date + 80), ('${uuid(6)}', 'half', 'HalfYearly', current_date + 9)`);
  await fresh.exec(read("../migrations/20261223040000_gym_websites.sql"));
  await fresh.exec(read("../migrations/20261231000000_website_with_any_paid_plan.sql"));
  const { rows } = await fresh.query("select gym_name from yearly_members join gym_profiles on id = gym_profile_id order by 1");
  await fresh.close();
  assert.deepEqual(rows.map((r) => r.gym_name), ["gift", "half", "short", "year"]);
});

test("website: a gym with no active plan can't buy one", async () => {
  await addGym(2, -1);
  assert.equal((await website(2)).error, "PLAN_ENDED");
});

test("website: a refund switches it off, and it can be bought again", async () => {
  await save(1, "balajipower"); const p = pay((await website()).order_id); await webhook("order.paid", p);
  assert.equal((await webhook("refund.processed", { ...p, amount_refunded: p.amount })).result, "REFUNDED");
  assert.equal(await visit("balajipower"), null);
  assert.equal(await left(), 20);
  await webhook("order.paid", pay((await website()).order_id, { id: "pay_again" }));
  assert.ok(await visit("balajipower"));
});

test("website: the address is checked, and fixed once paid", async () => {
  for (const bad of ["ab", "Balaji", "a--b", "-gym", "gym ", "a.b", "x".repeat(41)]) await assert.rejects(save(1, bad), /ADDRESS_INVALID/, String(bad));
  for (const bad of ["www", "admin", "mygymscribe", "razorpay-help"]) await assert.rejects(save(1, bad), /ADDRESS_TAKEN/, bad);
  for (const template of ["steel", "plate", "bell"]) await save(1, null, { template });
  await assert.rejects(save(1, "good", { template: "other" })); await assert.rejects(save(1, "good", { color: 9 }));
  await assert.rejects(save(1, "good", { content: { a: "x".repeat(61000) } }));
  await save(1, "good", { content: { intro: "One" } }); await webhook("order.paid", pay((await website()).order_id));
  assert.equal((await save(1, "other", { template: "bloom" })).slug, "good");
  const seen = await visit("good"); assert.deepEqual([seen.template, seen.content.intro], ["bloom", "One"], "words stay when only the look changes");
});

test("website: a draft needs no address, stays private, and opens as it was made", async () => {
  await addGym(2, 30); await save(2, "balajipowergym"); await webhook("order.paid", pay((await website(2)).order_id));
  assert.deepEqual(await save(1, null, { template: "bloom", color: 1, content: { intro: "Draft" } }), { slug: null, live: false }, "a taken name doesn't stop the draft");
  assert.equal((await visit("balajipowergym")).template, "iron");
  await save(1, "myownname"); assert.equal((await save(1, null, { template: "rope", content: { intro: "Two" } })).slug, "myownname", "saving more keeps the address");
  await webhook("order.paid", pay((await website()).order_id));
  const seen = await visit("myownname"); assert.deepEqual([seen.template, seen.content.intro], ["rope", "Two"]);
  // and a draft that never got an address still opens when its payment arrives
  await addGym(3, 30); await save(3, null, { template: "rope" }); await webhook("order.paid", pay((await website(3)).order_id));
  assert.equal((await visit("balajipowergym-2")).template, "rope");
});

test("website: owners can't open it themselves or see each other's", async () => {
  const other = await addGym(2, 30); await save(1, "balajipower"); await save(2, "othergym");
  for (const sql of ["update gym_websites set paid_at = now()", "insert into gym_websites (gym_profile_id, slug, template) select id, 'xyz', 'iron' from gym_profiles", "delete from gym_websites", `select open_gym_website('${gym}')`, "select website_address_free('abc', null)", "select * from yearly_members", "insert into yearly_members select id, '2099-01-01' from gym_profiles", `select website_offer('${gym}')`]) await assert.rejects(as(1, sql), /permission denied/, sql);
  assert.deepEqual((await as(1, "select slug from gym_websites")).map((r) => r.slug), ["balajipower"]);
  for (const sql of ["select * from gym_websites", "select save_my_website('iron', 0, 'abc', null)", "select get_my_website_offer()"]) await assert.rejects(as(0, sql), /permission denied/);
  // Photos: with an active plan, before paying too, only in the gym's own folder, 60 at most
  const add = (user, name) => as(user, "insert into storage.objects (bucket_id, name) values ('gym_websites', $1)", [name]);
  const ended = await addGym(3, -1); await assert.rejects(add(3, `${ended}/a.jpg`), /row-level security/);
  await add(1, `${gym}/a.jpg`);
  await assert.rejects(add(1, `${other}/a.jpg`), /row-level security/); await assert.rejects(add(2, `${gym}/b.jpg`), /row-level security/);
  await as(2, "delete from storage.objects"); assert.equal(await one("select count(*)::int from storage.objects"), 1);
  for (let i = 1; i < 60; i++) await add(1, `${gym}/${i}.jpg`);
  await assert.rejects(add(1, `${gym}/41.jpg`), /row-level security/);
});
