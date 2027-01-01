// The visitor's form and who can read what it saves, with the real migration in a throwaway in-memory Postgres (PGlite).
// Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const migration = readFileSync(new URL("../migrations/20270101000000_website_enquiries.sql", import.meta.url), "utf8");

const uid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
let db;
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const as = (role, n) => db.exec(`reset role; select set_config('test.uid', '${n ? uid(n) : ""}', false); set role ${role};`);
const send = (slug, name = "Rahul", phone = "98765 43210", ...more) =>
  db.query(`select send_website_enquiry(${[slug, name, phone, ...more].map((_, i) => `$${i + 1}`)})`, [slug, name, phone, ...more]);

before(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
    create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
    grant usage on schema auth, public to anon, authenticated;
    create table storage.objects (bucket_id text, name text);
    create table gym_profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique, subscription_expiry_date date);
    create table gym_websites (gym_profile_id uuid primary key references gym_profiles(id) on delete cascade, slug text, paid_at timestamptz);
    alter table gym_profiles enable row level security; grant select on gym_profiles to authenticated;
    create policy own on gym_profiles to authenticated using (user_id = auth.uid());
    create function website_upload_allowed(p_name text) returns boolean language sql as $f$ select false $f$;`);
  await db.exec(migration);
});

beforeEach(async () => {
  await db.exec("reset role; delete from gym_profiles;");
  for (const [n, slug, days, paid] of [[1, "ravi", 30, true], [2, "asha", 30, true], [3, "draft", 30, false], [4, "ended", -7, true], [5, "off", -8, true]]) {
    const [{ id }] = await rows("insert into gym_profiles (user_id, subscription_expiry_date) values ($1, current_date + $2::int) returning id", [uid(n), days]);
    await db.query("insert into gym_websites values ($1, $2, $3)", [id, slug, paid ? new Date() : null]);
  }
});

test("a visitor's form reaches only that gym's owner", async () => {
  await as("anon");
  await send("ravi", "  Rahul   Sharma ", "+91 98765-43210", "Free trial", "3 Months", " Tomorrow evening ");
  await assert.rejects(rows("select * from website_enquiries"), /permission denied/);
  await as("authenticated", 1);
  const [one, ...more] = await rows("select name, phone, topic, plan, message, status from website_enquiries");
  assert.deepEqual(one, { name: "Rahul Sharma", phone: "9876543210", topic: "Free trial", plan: "3 Months", message: "Tomorrow evening", status: "new" });
  assert.equal(more.length, 0);
  await as("authenticated", 2);
  assert.equal((await rows("select * from website_enquiries")).length, 0);
});

test("only a website that is on takes enquiries", async () => {
  await as("anon");
  await send("ended"); // the last of its 7 days
  for (const slug of ["draft", "off", "nobody", null]) await assert.rejects(send(slug), /ENQUIRY_CLOSED/);
});

test("a name and a real mobile number are needed, and long words are cut", async () => {
  await as("anon");
  for (const [name, phone] of [["", "9876543210"], ["  ", "9876543210"], [null, "9876543210"], ["Rahul", "12345"], ["Rahul", "1234567890"], ["Rahul", null]]) await assert.rejects(send("ravi", name, phone), /ENQUIRY_INVALID/);
  await send("ravi", "x".repeat(900), "9876543210", "y".repeat(900), "z".repeat(900), "m".repeat(9000));
  await as("authenticated", 1);
  assert.deepEqual(await rows("select length(name) n, length(topic) t, length(plan) p, length(message) m from website_enquiries"), [{ n: 60, t: 80, p: 80, m: 500 }]);
});

test("nobody can flood a gym", async () => {
  await as("anon");
  for (let i = 0; i < 3; i++) await send("ravi");
  await assert.rejects(send("ravi"), /ENQUIRY_TOO_MANY/);
  await send("asha"); // the same person can still ask another gym
  for (let i = 0; i < 57; i++) await send("ravi", "A", String(9000000000 + i));
  await assert.rejects(send("ravi", "A", "9111111111"), /ENQUIRY_TOO_MANY/);
  await db.exec("reset role; update website_enquiries set created_at = now() - interval '2 days'");
  await as("anon");
  await send("ravi");
});

test("an owner can mark and delete their own, and change nothing else", async () => {
  await as("anon");
  await send("ravi");
  await as("authenticated", 2);
  assert.equal((await rows("update website_enquiries set status = 'called' returning id")).length, 0);
  assert.equal((await rows("delete from website_enquiries returning id")).length, 0);
  await as("authenticated", 1);
  assert.equal((await rows("update website_enquiries set status = 'called' returning id")).length, 1);
  await assert.rejects(rows("update website_enquiries set status = 'x'"), /check constraint/);
  await assert.rejects(rows("update website_enquiries set phone = '9999999999'"), /permission denied/);
  await assert.rejects(rows("insert into website_enquiries (gym_profile_id, name, phone) select id, 'A', '9876543210' from gym_profiles"), /permission denied/);
  assert.equal((await rows("delete from website_enquiries returning id")).length, 1);
});

test("a gym's folder takes 80 photos", async () => {
  const [{ id }] = await rows("select id from gym_profiles where user_id = $1", [uid(1)]);
  const allowed = async () => (await rows("select website_upload_allowed($1) ok", [`${id}/a.jpg`]))[0].ok;
  await db.exec(`select set_config('test.uid', '${uid(1)}', false)`);
  await db.query("insert into storage.objects select 'gym_websites', $1 || '/' || n from generate_series(1, 79) n", [id]);
  assert.equal(await allowed(), true);
  await db.query("insert into storage.objects values ('gym_websites', $1)", [`${id}/80`]);
  assert.equal(await allowed(), false);
});
