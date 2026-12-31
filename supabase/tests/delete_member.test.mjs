// Deleting a member, with the live tables' own links, grants and rules, in a throwaway in-memory Postgres (PGlite).
// No migration is needed for it: this proves the rules already in place are enough. Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);

const uid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const OWNED = ["members", "member_subscriptions", "member_payments", "message_logs"];
const READ_ONLY = ["member_corrections", "training_plans", "training_marks"];
const ALL = [...OWNED, ...READ_ONLY];
let db, ravi, sunil, asha;
const one = async (sql, args) => Object.values((await db.query(sql, args)).rows[0])[0];
const as = (n) => db.exec(`reset role; select set_config('test.uid', '${uid(n)}', false); set role authenticated;`);
/** What deleteMember in src/lib/actions/members.ts sends. */
const remove = async (id) => {
  await db.query("delete from message_logs where member_id = $1 and gym_profile_id = current_gym_id()", [id]);
  return (await db.query("delete from members where id = $1 and gym_profile_id = current_gym_id() returning id", [id])).rows.length;
};
const left = async () => {
  await db.exec("reset role");
  return Promise.all(ALL.map((t) => one(`select count(*)::int from ${t}`)));
};

before(async () => {
  db = new PGlite();
  const gym = "gym_profile_id uuid not null references gym_profiles(id) on delete cascade";
  const member = "member_id uuid not null references members(id) on delete cascade";
  const id = "id uuid primary key default gen_random_uuid()";
  await db.exec(`create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
    grant usage on schema auth, public to authenticated;
    create table gym_profiles (${id}, user_id uuid unique);
    create function current_gym_id() returns uuid language sql stable set search_path = '' as $f$ select id from public.gym_profiles where user_id = auth.uid() limit 1 $f$;
    create table members (${id}, ${gym}, name text);
    create table member_subscriptions (${id}, ${gym}, ${member});
    create table member_payments (${id}, ${gym}, ${member}, subscription_id uuid not null references member_subscriptions(id) on delete cascade);
    create table message_logs (${id}, gym_profile_id uuid references gym_profiles(id), member_id uuid references members(id), subscription_id uuid references member_subscriptions(id) on delete set null);
    create table member_corrections (${id}, ${gym}, ${member});
    create table training_plans (${id}, ${gym}, ${member});
    create table training_marks (plan_id uuid not null references training_plans(id) on delete cascade, ${gym});
    alter table gym_profiles enable row level security; grant select on gym_profiles to authenticated;
    create policy own on gym_profiles to authenticated using (user_id = auth.uid());
    ${ALL.map((t) => `alter table ${t} enable row level security;
      grant ${OWNED.includes(t) ? "select, insert, update, delete" : "select"} on ${t} to authenticated;
      create policy own on ${t} ${OWNED.includes(t) ? "" : "for select"} to authenticated using (gym_profile_id = current_gym_id());`).join("\n")}`);
});

beforeEach(async () => {
  await db.exec("reset role; delete from message_logs; delete from gym_profiles;");
  const add = async (n, name) => {
    const gym = await one("insert into gym_profiles (user_id) values ($1) on conflict (user_id) do update set user_id = excluded.user_id returning id", [uid(n)]);
    const id = await one("insert into members (gym_profile_id, name) values ($1, $2) returning id", [gym, name]);
    const sub = await one("insert into member_subscriptions (gym_profile_id, member_id) values ($1, $2) returning id", [gym, id]);
    await db.query("insert into member_payments (gym_profile_id, member_id, subscription_id) values ($1, $2, $3)", [gym, id, sub]);
    await db.query("insert into message_logs (gym_profile_id, member_id, subscription_id) values ($1, $2, $3)", [gym, id, sub]);
    await db.query("insert into member_corrections (gym_profile_id, member_id) values ($1, $2)", [gym, id]);
    const plan = await one("insert into training_plans (gym_profile_id, member_id) values ($1, $2) returning id", [gym, id]);
    await db.query("insert into training_marks (plan_id, gym_profile_id) values ($1, $2)", [plan, gym]);
    return id;
  };
  [ravi, sunil, asha] = [await add(1, "Ravi"), await add(1, "Sunil"), await add(2, "Asha")];
});

test("an owner's delete takes every record of that member, and nobody else's", async () => {
  await as(1);
  assert.equal(await remove(ravi), 1);
  assert.deepEqual(await left(), ALL.map(() => 2));
  for (const t of ALL.filter((t) => !["members", "training_marks"].includes(t))) {
    assert.equal(await one(`select count(*)::int from ${t} where member_id = $1`, [ravi]), 0, t);
    for (const id of [sunil, asha]) assert.equal(await one(`select count(*)::int from ${t} where member_id = $1`, [id]), 1, t);
  }
});

test("another gym's owner can't delete a member or any of their records", async () => {
  await as(2);
  assert.equal(await remove(ravi), 0);
  await db.query("delete from message_logs where member_id = $1", [ravi]);
  assert.equal((await db.query("delete from members where id = $1 returning id", [ravi])).rows.length, 0);
  assert.deepEqual(await left(), ALL.map(() => 3));
});

test("without clearing the messages first, the delete is refused and nothing goes", async () => {
  await as(1);
  await assert.rejects(db.query("delete from members where id = $1", [ravi]), /message_logs/);
  assert.deepEqual(await left(), ALL.map(() => 3));
});
