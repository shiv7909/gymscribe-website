// Runs the real migration against a throwaway in-memory Postgres (PGlite). Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const live = readFileSync(new URL("./member_functions_live_before.sql", import.meta.url), "utf8");
const migration = readFileSync(new URL("../migrations/20261230000000_personal_training.sql", import.meta.url), "utf8");

const uid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const rest = { title: "", moves: [] };
const chest = { title: "Chest", moves: [{ name: "Bench press", amount: "4 × 10" }] };
const week = [chest, rest, rest, rest, rest, rest, rest];
let db, ravi, asha;
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const one = async (sql, args) => Object.values((await rows(sql, args))[0])[0];
const as = (n, role = "authenticated") => db.exec(`reset role; select set_config('test.uid', '${uid(n)}', false); set role ${role};`);
const day = (offset) => one("select (current_date + $1::int)::text", [offset]);
const call = (name, args) => one(`select ${name}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`)})`, Object.values(args).map((v) => (Array.isArray(v) ? JSON.stringify(v) : v)));
const refuses = (promise, code) => assert.rejects(promise, new RegExp(code));
const save = async (fields = {}) => call("save_training_plan", { p_member_id: ravi, p_name: "Muscle gain", p_start_date: await day(-10), p_weeks: 8, p_week: week, ...fields });

before(async () => {
  db = new PGlite();
  await db.exec(`set timezone = 'Asia/Kolkata'; create role anon; create role authenticated;
    create schema auth; create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
    grant usage on schema auth, public to authenticated, anon;
    create table gym_profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique, subscription_expiry_date date);
    create table members (id uuid primary key default gen_random_uuid(), gym_profile_id uuid references gym_profiles(id), name text, status text default 'Active');
    create function current_gym_id() returns uuid language sql stable set search_path = '' as $f$ select id from public.gym_profiles where user_id = auth.uid() limit 1 $f$;
    ${/CREATE OR REPLACE FUNCTION public\.require_active_gym[\s\S]*?\$function\$[\s\S]*?\$function\$;?/.exec(live)[0].replace(/;?$/, ";")}
    alter table gym_profiles enable row level security; grant select on gym_profiles, members to authenticated;
    create policy own on gym_profiles to authenticated using (user_id = auth.uid());`);
  await db.exec(migration);
});

beforeEach(async () => {
  await db.exec("reset role; delete from members; delete from gym_profiles;");
  for (const n of [1, 2]) await db.query("insert into gym_profiles (user_id, subscription_expiry_date) values ($1, current_date + 30)", [uid(n)]);
  const add = (name, n) => one("insert into members (gym_profile_id, name) select id, $1 from gym_profiles where user_id = $2 returning id", [name, uid(n)]);
  [ravi, asha] = [await add("Ravi", 1), await add("Asha", 2)];
  await as(1);
});

test("a plan runs from its start to a Sunday, however it starts", async () => {
  const monday = (offset) => one("select (date_trunc('week', current_date::timestamp)::date + 7 + $1::int)::text", [offset]);
  for (const [from, weeks, to] of [[0, 8, 55], [3, 1, 6], [6, 2, 13]]) {
    const [start, end] = [await monday(from), await monday(to)];
    await db.exec("reset role; delete from training_plans;"); await as(1);
    const id = await save({ p_start_date: start, p_weeks: weeks });
    assert.equal(await one("select end_date::text from training_plans where id = $1", [id]), end);
  }
});

test("one running plan at a time, and a new one after the old one is stopped or over", async () => {
  const id = await save();
  await refuses(save(), "TRAINING_RUNNING");
  await call("stop_training", { p_plan_id: id });
  await refuses(call("stop_training", { p_plan_id: id }), "TRAINING_NOT_FOUND");
  await refuses(save({ p_member_id: null, p_plan_id: id }), "TRAINING_NOT_FOUND");
  await save({ p_start_date: await day(-60), p_weeks: 2 });
  await save();
  assert.equal(await one("select count(*)::int from training_plans"), 3);
});

test("changing a plan keeps its marks, its changed weeks and its member", async () => {
  const id = await save();
  await call("mark_training", { p_plan_id: id, p_day: await day(0), p_done: true });
  await call("save_training_week", { p_plan_id: id, p_number: 3, p_week: [rest, chest, rest, rest, rest, rest, rest] });
  assert.equal(await save({ p_member_id: null, p_plan_id: id, p_name: " Strength ", p_trainer: "Coach", p_session_time: "06:30" }), id);
  const [plan] = await rows("select member_id, name, trainer, session_time::text t, changes from training_plans");
  assert.deepEqual([plan.member_id, plan.name, plan.trainer, plan.t, plan.changes["3"][1].title], [ravi, "Strength", "Coach", "06:30:00", "Chest"]);
  await call("save_training_week", { p_plan_id: id, p_number: 3 });
  assert.deepEqual(await one("select changes from training_plans"), {});
  assert.equal(await one("select count(*)::int from training_marks"), 1);
  for (const n of [0, 9]) await refuses(call("save_training_week", { p_plan_id: id, p_number: n, p_week: week }), "TRAINING_INVALID");
});

test("a day can be marked, changed and cleared, but not before it comes or outside the plan", async () => {
  const id = await save();
  const mark = async (offset, done) => call("mark_training", { p_plan_id: id, p_day: await day(offset), p_done: done });
  await mark(0, true);
  await mark(0, false);
  assert.deepEqual(await rows("select done from training_marks"), [{ done: false }]);
  await mark(0, null);
  assert.equal(await one("select count(*)::int from training_marks"), 0);
  await refuses(mark(1, true), "TRAINING_DAY");
  await refuses(mark(-11, true), "TRAINING_DAY");
});

test("wrong plans are refused", async () => {
  const bad = [
    { p_name: "  " }, { p_name: "x".repeat(61) }, { p_trainer: "x".repeat(61) }, { p_weeks: 0 }, { p_weeks: 53 }, { p_weeks: null }, { p_start_date: null }, { p_start_date: "1990-01-01" },
    { p_week: null }, { p_week: week.slice(1) }, { p_week: [...week.slice(1), {}] }, { p_week: [...week.slice(1), "x"] }, { p_week: [...week.slice(1), { title: "", moves: chest.moves }] },
    { p_week: [...week.slice(1), { title: "A", moves: [{ name: "", amount: "" }] }] }, { p_week: [...week.slice(1), { title: "A", moves: [{ name: "B" }] }] },
    { p_week: [...week.slice(1), { title: "A", moves: ["B"] }] }, { p_week: [...week.slice(1), { title: "A", moves: [{ name: "B", amount: 4 }] }] },
  ];
  for (const fields of bad) await assert.rejects(save(fields), /TRAINING_INVALID/, JSON.stringify(fields));
  await refuses(save({ p_week: Array(7).fill(rest) }), "TRAINING_EMPTY");
  await db.exec("reset role; update members set status = 'Inactive';"); await as(1);
  await refuses(save(), "TRAINING_MEMBER_LEFT");
});

test("another gym can't see or change anything, and nobody can write around the functions", async () => {
  await refuses(save({ p_member_id: asha }), "MEMBER_NOT_FOUND");
  const id = await save();
  await call("mark_training", { p_plan_id: id, p_day: await day(0), p_done: true });
  await as(2);
  for (const table of ["training_plans", "training_marks"]) assert.deepEqual(await rows(`select * from ${table}`), []);
  await refuses(save({ p_member_id: null, p_plan_id: id }), "TRAINING_NOT_FOUND");
  await refuses(call("save_training_week", { p_plan_id: id, p_number: 1 }), "TRAINING_NOT_FOUND");
  await refuses(call("mark_training", { p_plan_id: id, p_day: await day(0), p_done: false }), "TRAINING_NOT_FOUND");
  await refuses(call("stop_training", { p_plan_id: id }), "TRAINING_NOT_FOUND");
  await as(1);
  for (const sql of ["update training_plans set name = 'x'", "delete from training_marks", "insert into training_marks select * from training_marks"]) await refuses(db.exec(sql), "permission denied");
  await as(1, "anon");
  await refuses(rows("select * from training_plans"), "permission denied");
  await refuses(call("stop_training", { p_plan_id: id }), "permission denied");
});

test("a gym whose GymScribe plan ended can look but not change, and deleting a member deletes their plan", async () => {
  const id = await save();
  await call("mark_training", { p_plan_id: id, p_day: await day(0), p_done: true });
  await db.exec("reset role; update gym_profiles set subscription_expiry_date = current_date - 1;"); await as(1);
  assert.equal((await rows("select id from training_plans")).length, 1);
  await refuses(save({ p_member_id: null, p_plan_id: id }), "SUBSCRIPTION_EXPIRED");
  await refuses(call("mark_training", { p_plan_id: id, p_day: await day(0) }), "SUBSCRIPTION_EXPIRED");
  await db.exec("reset role; delete from members;");
  assert.equal(await one("select ((select count(*) from training_plans) + (select count(*) from training_marks))::int"), 0);
});
