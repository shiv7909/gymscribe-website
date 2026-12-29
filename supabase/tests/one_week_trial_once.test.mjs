// Runs the real migration against a throwaway in-memory Postgres (PGlite). Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const migration = readFileSync(new URL("../migrations/20261223030000_one_week_trial_once.sql", import.meta.url), "utf8");

// The live tables, rules and functions this depends on (copied 23 Dec 2026).
const mine = (t) => `create table ${t} (id uuid primary key default gen_random_uuid(), gym_profile_id uuid not null references gym_profiles(id) on delete cascade, name text);
  alter table ${t} enable row level security; grant all on ${t} to authenticated, service_role;
  create policy own on ${t} to authenticated using (gym_profile_id in (select id from gym_profiles where user_id = auth.uid()))
    with check (gym_profile_id in (select id from gym_profiles where user_id = auth.uid()));`;
const LIVE = `set timezone = 'Asia/Kolkata';
  create role anon; create role authenticated; create role service_role bypassrls;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  create schema auth; grant usage on schema auth to authenticated;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  create table gym_profiles (id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
    phone text not null, subscription_tier text default 'Trial', subscription_start_date date, subscription_expiry_date date, created_at timestamptz default now());
  alter table gym_profiles enable row level security;
  create policy i on gym_profiles for insert to authenticated with check (auth.uid() = user_id);
  create policy s on gym_profiles for select to authenticated using (auth.uid() = user_id);
  create policy u on gym_profiles for update to authenticated using (auth.uid() = user_id);
  create function normalize_phone(p text) returns text language sql immutable set search_path to '' as $$
    select case when d ~ '^[0-9]{10}$' then d when d ~ '^91[0-9]{10}$' then substr(d, 3) when d ~ '^0[0-9]{10}$' then substr(d, 2) end
      from (select regexp_replace(coalesce(p, ''), '\\D', '', 'g') as d) x $$;
  create function set_gym_trial() returns trigger language plpgsql set search_path to '' as $$ begin
    new.subscription_tier := 'Trial'; new.subscription_start_date := current_date; new.subscription_expiry_date := current_date + 40; return new; end $$;
  create trigger trigger_set_gym_trial before insert on gym_profiles for each row execute function set_gym_trial();
  create function protect_gym_profile_fields() returns trigger language plpgsql set search_path to '' as $$ begin
    if current_user in ('authenticated', 'anon') and (new.subscription_expiry_date is distinct from old.subscription_expiry_date) then
      raise exception 'FORBIDDEN_FIELD'; end if; return new; end $$;
  create trigger protect before update on gym_profiles for each row execute function protect_gym_profile_fields();
  ${["members", "member_subscriptions", "member_payments", "gym_membership_plans"].map(mine).join("\n")}`;
const TABLES = ["members", "member_subscriptions", "member_payments", "gym_membership_plans"];

let db;
beforeEach(async () => { db = new PGlite(); await db.exec(LIVE); });
const go = () => db.exec(migration);

async function as(user, work) {
  await db.exec(`select set_config('app.uid', '${user}', false); set role authenticated`);
  try { return await work(); } finally { await db.exec("reset role"); }
}
async function signUp(email, phone, extra = {}) {
  const user = (await db.query("insert into auth.users (email) values ($1) returning id", [email])).rows[0].id;
  const cols = { user_id: user, phone, ...extra };
  const names = Object.keys(cols);
  const gym = await as(user, async () => (await db.query(
    `insert into gym_profiles (${names}) values (${names.map((_, i) => `$${i + 1}`)}) returning id, subscription_tier as tier, subscription_expiry_date - current_date as left`,
    Object.values(cols))).rows[0]);
  return { user, ...gym };
}
const end = (gym, days = 1) => db.query("update gym_profiles set subscription_expiry_date = current_date - $1::int where id = $2", [days, gym]);
const remove = (user) => db.query("delete from auth.users where id = $1", [user]);
/** Time passes for the trial and for the note that it was used. */
const pass = (days) => db.exec(`update used_trials set ends_on = ends_on - ${days}; update gym_profiles set subscription_expiry_date = subscription_expiry_date - ${days}`);

test("BEFORE: 40 days, again after deleting the account, and an ended gym can still write", async () => {
  const a = await signUp("a@x.com", "9000000001");
  assert.equal(a.left, 40);
  await end(a.id);
  for (const t of TABLES) await as(a.user, () => db.query(`insert into ${t} (gym_profile_id, name) values ($1, 'x')`, [a.id]));
  await remove(a.user);
  assert.equal((await signUp("a@x.com", "9000000001")).left, 40);
});

test("a new gym gets 7 days, whatever the request asks for", async () => {
  await go();
  assert.equal((await signUp("a@x.com", "9000000001")).left, 7);
  const cheat = await signUp("b@x.com", "9000000002", { subscription_expiry_date: "2099-01-01", subscription_tier: "Yearly" });
  assert.deepEqual([cheat.left, cheat.tier], [7, "Trial"]);
  await assert.rejects(as(cheat.user, () => db.query("update gym_profiles set subscription_expiry_date = '2099-01-01'")), /FORBIDDEN_FIELD/);
});

test("deleting the account and coming back doesn't restart it", async () => {
  await go();
  await remove((await signUp("a@x.com", "9000000001")).user);
  await pass(3);
  const again = await signUp("a@x.com", "9000000001");
  assert.equal(again.left, 4);
  await remove(again.user);
  await pass(10);
  assert.equal((await signUp("a@x.com", "9000000009")).left, -6);
});

for (const [what, email, phone] of [
  ["the same phone with a new email", "new@y.com", "+91 90000 00001"],
  ["capitals and a plus sign", "Owner.One+2@Gmail.com", "9000000005"],
  ["Gmail dots", "o.w.n.e.r.one@googlemail.com", "9000000005"],
]) test(`no second free week: ${what}`, async () => {
  await go();
  await signUp("owner.one@gmail.com", "9000000001");
  await pass(8);
  assert.equal((await signUp(email, phone)).left, -1);
});

test("different people don't block each other, even with odd phone numbers", async () => {
  await go();
  await signUp("a.b@x.com", "12345");
  await pass(8);
  assert.equal((await signUp("ab@x.com", "12345")).left, 7);
});

test("the proven email counts, not one typed into the request", async () => {
  await go();
  const a = await signUp("a@x.com", "9000000001");
  await pass(8);
  await remove(a.user);
  assert.equal((await signUp("a@x.com", "9000000002")).left, -1);
});

test("once the plan has ended nothing can be added or changed directly, and paying opens it again", async () => {
  await go();
  const a = await signUp("a@x.com", "9000000001");
  const add = (t) => as(a.user, () => db.query(`insert into ${t} (gym_profile_id, name) values ($1, 'x')`, [a.id]));
  for (const t of TABLES) await add(t);
  await end(a.id, 0); // the last day still counts
  for (const t of TABLES) await add(t);
  await end(a.id);
  for (const t of TABLES) {
    await assert.rejects(add(t), /SUBSCRIPTION_EXPIRED/);
    await assert.rejects(as(a.user, () => db.query(`update ${t} set name = 'y'`)), /SUBSCRIPTION_EXPIRED/);
    assert.equal((await as(a.user, () => db.query(`select * from ${t}`))).rows.length, 2);
    await as(a.user, () => db.query(`delete from ${t}`));
  }
  await db.exec("set role service_role");
  await db.query("insert into members (gym_profile_id) values ($1)", [a.id]); // the server still can
  await db.exec("reset role");
  await end(a.id, -90);
  for (const t of TABLES) await add(t);
});

test("gyms already here keep their dates, and have had their trial", async () => {
  const old = await signUp("old@x.com", "9000000001");
  await db.query("update gym_profiles set subscription_expiry_date = '2053-05-16', created_at = now() - interval '100 days' where id = $1", [old.id]);
  await go();
  assert.equal((await db.query("select subscription_expiry_date::text as d from gym_profiles")).rows[0].d, "2053-05-16");
  await remove(old.user);
  assert.equal((await signUp("old@x.com", "9000000001")).left, -60);
});

test("nobody can read or clear the list of used trials", async () => {
  await go();
  const a = await signUp("a@x.com", "9000000001");
  for (const sql of ["select * from used_trials", "delete from used_trials"]) await assert.rejects(as(a.user, () => db.query(sql)), /permission denied/);
  const kept = (await db.query("select string_agg(key, ' ') as k from used_trials")).rows[0].k;
  assert.doesNotMatch(kept, /9000000001|a@x/);
});

test("later made 30 days: new gyms get them once, and gyms on 7 days keep their date", async () => {
  await go();
  const early = await signUp("early@x.com", "9000000001");
  await db.exec(readFileSync(new URL("../migrations/20261229000000_thirty_day_trial.sql", import.meta.url), "utf8"));
  assert.equal((await db.query("select subscription_expiry_date - current_date as left from gym_profiles where id = $1", [early.id])).rows[0].left, 7);
  const later = await signUp("later@x.com", "9000000002", { subscription_expiry_date: "2099-01-01" });
  assert.deepEqual([later.left, later.tier], [30, "Trial"]);
  await remove(later.user);
  await pass(10);
  assert.equal((await signUp("other@x.com", "9000000002")).left, 20);
  await assert.rejects(as(early.user, () => db.query("select public.set_gym_trial()")), /permission denied|trigger functions/);
});
