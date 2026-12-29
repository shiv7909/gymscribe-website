// Runs the real migration against a throwaway in-memory Postgres (PGlite). Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const TABLES = `set timezone = 'Asia/Kolkata'; create role anon; create role authenticated;
  create schema auth; create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
  grant usage on schema auth, public to authenticated, anon;
  create table gym_profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique, subscription_expiry_date date);
  create table gym_membership_plans (id uuid primary key default gen_random_uuid(), gym_profile_id uuid references gym_profiles(id), plan_name text, duration_months int, price numeric, is_active boolean default true);
  create table members (id uuid primary key default gen_random_uuid(), gym_profile_id uuid references gym_profiles(id), name text, phone text, address text, gender text, dob date, profile_url text, status text default 'Active', notes text, created_at timestamptz default now(), updated_at timestamptz default now());
  create table member_subscriptions (id uuid primary key default gen_random_uuid(), member_id uuid not null references members(id) on delete cascade, gym_profile_id uuid not null, gym_plan_id uuid, plan_name text, start_date date, expiry_date date,
    total_amount numeric, discount_amount numeric default 0, final_amount numeric, payment_status text, is_active boolean default true, created_at timestamptz default now(), updated_at timestamptz default now(),
    kind text not null default 'plan', concession_amount numeric not null default 0, concession_date date, check (expiry_date > start_date), check (final_amount >= 0 and final_amount <= total_amount));
  create unique index on member_subscriptions (member_id) where is_active;
  create table member_payments (id uuid primary key default gen_random_uuid(), subscription_id uuid not null references member_subscriptions(id) on delete cascade, member_id uuid not null, gym_profile_id uuid not null, amount_paid numeric check (amount_paid > 0), payment_date date default current_date, receipt_url text, created_at timestamptz default now());
  create table message_logs (id uuid primary key default gen_random_uuid(), member_id uuid references members(id), subscription_id uuid constraint message_logs_subscription_id_fkey references member_subscriptions(id));
  create function current_gym_id() returns uuid language sql stable set search_path = '' as $f$ select id from public.gym_profiles where user_id = auth.uid() limit 1 $f$;
  create function normalize_phone(p text) returns text language sql immutable as $f$ select p $f$;`;
const RULES = `
  create trigger s after insert or update on member_subscriptions for each row execute function update_member_status_on_subscription();
  create trigger p after insert on member_payments for each row execute function update_subscription_payment_status();
  -- Stands in for the WhatsApp triggers, which also only run on insert.
  create function log_message() returns trigger language plpgsql security definer as $f$ begin insert into public.message_logs (member_id, subscription_id) values (new.member_id, new.subscription_id); return new; end $f$;
  create trigger m after insert on member_payments for each row execute function log_message();
  ${["gym_profiles", "gym_membership_plans", "members", "member_subscriptions", "member_payments"].map((t) => `
  alter table ${t} enable row level security; grant all on ${t} to authenticated;
  create policy own on ${t} to authenticated using (${t === "gym_profiles" ? "user_id = auth.uid()" : "gym_profile_id = current_gym_id()"});`).join("")}`;

const uid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
let db, month, quarter, phone = 0;
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const one = async (sql, args) => Object.values((await rows(sql, args))[0])[0];
const as = (n) => db.exec(`reset role; select set_config('test.uid', '${uid(n)}', false); set role authenticated;`);
const day = (offset) => one(`select (current_date + $1::int)::text`, [offset]);
const call = (name, args) => one(`select ${name}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`)})`, Object.values(args));
const refuses = (promise, code) => assert.rejects(promise, new RegExp(code));

const add = async (offset, paid = 1000, plan = month) =>
  (await call("add_member", { p_name: "Ravi", p_phone: String(9000000000 + ++phone), p_gym_plan_id: plan, p_start_date: await day(offset), p_amount_paid: paid })).member_id;
const renew = (id, start = null, paid = 1000) => call("renew_member", { p_member_id: id, p_gym_plan_id: month, p_start_date: start, p_amount_paid: paid });
const subs = (id) => rows("select id, plan_name, start_date::text s, expiry_date::text e, final_amount::int f, payment_status p, is_active a from member_subscriptions where member_id = $1 order by start_date", [id]);
const pay = (id) => one("select id from member_payments where member_id = $1 order by created_at desc limit 1", [id]);
const log = (id) => rows("select kind, before, after from member_corrections where member_id = $1 order by created_at", [id]);

/** The member's own page and the members list must always agree. */
async function check(id, status, due) {
  const { actions } = await call("get_member_details", { p_member_id: id });
  const [row] = await rows("select membership_status, days_remaining, pending_amount::int due from get_members_list(p_limit => 200) where member_id = $1", [id]);
  assert.deepEqual([actions.membership_status, Number(actions.pending_amount)], [status, due]);
  assert.deepEqual([row.membership_status, row.due], [status, due]);
  assert.equal(row.days_remaining, actions.days_remaining ?? -actions.overdue_days);
}

before(async () => {
  db = new PGlite();
  await db.exec(TABLES);
  await db.exec(read("./member_functions_live_before.sql"));
  await db.exec(RULES);
  await db.exec(read("../migrations/20261229010000_correct_wrong_entries.sql"));
  for (const n of [1, 2]) await db.query("insert into gym_profiles (user_id, subscription_expiry_date) values ($1, current_date + 30)", [uid(n)]);
  const plan = (name, months, price) => one("insert into gym_membership_plans (gym_profile_id, plan_name, duration_months, price) select id, $1, $2, $3 from gym_profiles where user_id = $4 returning id", [name, months, price, uid(1)]);
  month = await plan("1 month", 1, 1000);
  quarter = await plan("3 months", 3, 2700);
});
beforeEach(() => as(1));
after(() => db.close());

test("a renewal can't start before the paid days end", async () => {
  const id = await add(-20);
  const [{ e }] = await subs(id);
  await refuses(renew(id, await day(0)), "START_BEFORE_PLAN_ENDS");
  await refuses(renew(id, await day(-25)), "START_BEFORE_PLAN_ENDS");
  assert.equal((await subs(id)).length, 1);
  await renew(id);
  assert.equal((await subs(id))[1].s, e);
  await check(id, "Active", 0);
  await refuses(renew(id, e), "START_BEFORE_PLAN_ENDS"); // already renewed ahead
});

test("an overdue member can restart today, or from the day the plan ended", async () => {
  for (const back of [false, true]) {
    const id = await add(-40);
    const [{ e }] = await subs(id);
    await refuses(renew(id, await day(-39)), "START_BEFORE_PLAN_ENDS");
    await renew(id, back ? e : null);
    assert.equal((await subs(id))[1].s, back ? e : await day(0));
    await check(id, "Active", 0);
  }
});

test("someone who left with extra days can rejoin, but not inside those days", async () => {
  const id = await add(-45);
  await call("mark_member_left", { p_member_id: id, p_last_day: await day(-5), p_extra_amount: 300 });
  const rejoin = (start) => call("rejoin_member", { p_member_id: id, p_gym_plan_id: month, p_extra_paid: 100, p_start_date: start, p_amount_paid: 1000 });
  await refuses(rejoin(await day(-6)), "START_BEFORE_PLAN_ENDS");
  await rejoin(null);
  await check(id, "Active", 0);
});

test("a wrong payment can be made smaller, and what is due comes back", async () => {
  const id = await add(-2);
  await call("correct_member_payment", { p_payment_id: await pay(id), p_amount: 100, p_payment_date: await day(-1) });
  assert.deepEqual((await rows("select amount_paid::int a, payment_date::text d from member_payments where member_id = $1", [id])), [{ a: 100, d: await day(-1) }]);
  assert.equal((await subs(id))[0].p, "Partial");
  await check(id, "Active", 900);
  const [entry] = await log(id);
  assert.deepEqual([entry.kind, entry.before.amount_paid, entry.after.amount_paid], ["payment_changed", 1000, 100]);
  await call("correct_member_payment", { p_payment_id: await pay(id), p_amount: 1000 });
  assert.equal((await subs(id))[0].p, "Paid");
});

test("a payment can be removed", async () => {
  const id = await add(-2);
  await call("correct_member_payment", { p_payment_id: await pay(id), p_remove: true });
  assert.equal((await subs(id))[0].p, "Pending");
  await check(id, "Active", 1000);
  assert.deepEqual((await log(id)).map((l) => [l.kind, l.after]), [["payment_removed", null]]);
});

test("a payment can't become wrong", async () => {
  const id = await add(-2, 400);
  const sub = (await subs(id))[0].id;
  await call("record_member_payment", { p_subscription_id: sub, p_amount: 500 });
  const fix = async (args) => call("correct_member_payment", { p_payment_id: await pay(id), ...args });
  await refuses(fix({ p_amount: 601 }), "PAYMENT_EXCEEDS_BALANCE");
  for (const bad of [0, -5, "NaN", null]) await refuses(fix({ p_amount: bad }), "INVALID_AMOUNT");
  await refuses(fix({ p_amount: 5, p_payment_date: await day(1) }), "INVALID_PAYMENT_DATE");
  await refuses(call("correct_member_payment", { p_payment_id: uid(9), p_amount: 5 }), "PAYMENT_NOT_FOUND");
  assert.equal((await log(id)).length, 0);
  await check(id, "Active", 100);
});

test("a wrong year or date is put right", async () => {
  const id = await add(36500);
  const [{ id: sub }] = await subs(id);
  await call("correct_membership", { p_subscription_id: sub, p_start_date: await day(-5) });
  const [now] = await subs(id);
  assert.equal(now.e, await one("select ($1::date + interval '1 month')::date::text", [now.s]));
  await check(id, "Active", 0);
  await call("correct_membership", { p_subscription_id: sub, p_start_date: await day(-60) });
  await check(id, "Expired", 0);
  assert.deepEqual((await log(id)).map((l) => l.kind), ["membership_changed", "membership_changed"]);
});

test("a wrong plan or discount is put right", async () => {
  const id = await add(-2);
  const [{ id: sub, s }] = await subs(id);
  await call("correct_membership", { p_subscription_id: sub, p_gym_plan_id: quarter });
  assert.deepEqual((await subs(id)).map((x) => [x.plan_name, x.s, x.f, x.p]), [["3 months", s, 2700, "Partial"]]);
  await check(id, "Active", 1700);
  await call("correct_membership", { p_subscription_id: sub, p_discount: 1700 });
  await check(id, "Active", 0);
  await refuses(call("correct_membership", { p_subscription_id: sub, p_discount: 1701 }), "PAID_MORE_THAN_PLAN");
  await refuses(call("correct_membership", { p_subscription_id: sub, p_discount: 2701 }), "DISCOUNT_EXCEEDS_PRICE");
  await refuses(call("correct_membership", { p_subscription_id: sub, p_discount: -1 }), "INVALID_AMOUNT");
});

test("a correction keeps the price and length the plan was sold with", async () => {
  const id = await add(-2);
  await db.query("update gym_membership_plans set price = 1500, duration_months = 6 where id = $1", [month]);
  try {
    const [old] = await subs(id);
    await call("correct_membership", { p_subscription_id: old.id, p_gym_plan_id: month, p_discount: 0, p_start_date: old.s });
    assert.deepEqual(await subs(id), [old]);
    await call("correct_membership", { p_subscription_id: old.id, p_gym_plan_id: month, p_start_date: await day(-3) });
    const [now] = await subs(id);
    assert.deepEqual([now.f, now.e], [1000, await one("select (current_date - 3 + interval '1 month')::date::text")]);
  } finally {
    await db.query("update gym_membership_plans set price = 1000, duration_months = 1 where id = $1", [month]);
  }
});

test("a corrected renewal can't overlap the plan before it, and old plans are closed", async () => {
  const id = await add(-20);
  await renew(id);
  const [first, second] = await subs(id);
  await refuses(call("correct_membership", { p_subscription_id: second.id, p_start_date: await day(0) }), "START_BEFORE_PLAN_ENDS");
  await refuses(call("correct_membership", { p_subscription_id: first.id, p_discount: 5 }), "NOT_CURRENT_MEMBERSHIP");
  await refuses(call("undo_renewal", { p_subscription_id: first.id }), "NOT_CURRENT_MEMBERSHIP");
});

test("undoing a renewal brings back the plan before it, even after its receipt was sent", async () => {
  const id = await add(-20);
  const before = await subs(id);
  await renew(id);
  await call("undo_renewal", { p_subscription_id: (await subs(id))[1].id });
  assert.deepEqual(await subs(id), before);
  assert.equal(await one("select count(*)::int from member_payments where member_id = $1", [id]), 1);
  await check(id, "Active", 0);
  const [entry] = await log(id);
  assert.deepEqual([entry.kind, entry.before.payments.length], ["membership_removed", 1]);
  await db.exec("reset role");
  assert.equal(await one("select count(*)::int from message_logs where member_id = $1", [id]), 2);
  await as(1);
  await refuses(call("undo_renewal", { p_subscription_id: before[0].id }), "FIRST_MEMBERSHIP");
});

test("undoing the renewal of an overdue member makes them overdue again", async () => {
  const id = await add(-40);
  await renew(id);
  await call("undo_renewal", { p_subscription_id: (await subs(id))[1].id });
  await check(id, "Expired", 0);
});

test("another gym, a signed-out visitor and a gym whose plan ended can't correct anything", async () => {
  const id = await add(-2);
  const [payment, [{ id: sub }]] = [await pay(id), await subs(id)];
  const tries = [["correct_member_payment", { p_payment_id: payment, p_amount: 5 }], ["correct_membership", { p_subscription_id: sub, p_discount: 5 }], ["undo_renewal", { p_subscription_id: sub }]];
  await as(2);
  for (const [name, args] of tries) await refuses(call(name, args), "NOT_FOUND");
  await db.exec("reset role; set role anon");
  for (const [name, args] of tries) await refuses(call(name, args), "permission denied");
  await db.exec("reset role; update gym_profiles set subscription_expiry_date = current_date - 1 where user_id = '" + uid(1) + "'");
  await as(1);
  for (const [name, args] of tries) await refuses(call(name, args), "SUBSCRIPTION_EXPIRED");
  await db.exec("reset role; update gym_profiles set subscription_expiry_date = current_date + 30");
  await as(1);
  await call("correct_member_payment", { p_payment_id: payment, p_amount: 5 });
  await refuses(db.query("delete from member_corrections"), "permission denied");
  await as(2);
  assert.equal((await log(id)).length, 0);
});
