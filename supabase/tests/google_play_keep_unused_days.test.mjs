// Runs the real migration on a throwaway in-memory Postgres (PGlite). Never touches the live database.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD node --test <this file>
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const req = createRequire(`${process.env.PGLITE_DIR ?? process.cwd()}/x.js`);
const { PGlite } = await import(pathToFileURL(req.resolve("@electric-sql/pglite")).href);

// The only change to the SQL under test: "now" comes from a clock the tests can move.
const load = (f) => readFileSync(new URL(f, import.meta.url), "utf8")
  .replace(/\bnow\(\)/g, "public.test_now()").replace(/\bCURRENT_DATE\b/g, "public.test_now()::date");
const BEFORE = load("./google_play_live_before.sql");
const MIGRATION = load("../migrations/20261223000000_google_play_keep_unused_days.sql");

const S = (s) => `SUBSCRIPTION_STATE_${s}`;
const at = (d) => `${d} 12:00:00+05:30`;

async function world({ expiry, today, fixed = true, tier = "Trial" }) {
  const db = new PGlite();
  await db.exec(`SET timezone = 'Asia/Kolkata'; CREATE TABLE public.test_clock(t timestamptz);
    INSERT INTO public.test_clock VALUES ('${at(today)}');
    CREATE FUNCTION public.test_now() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT t FROM public.test_clock';`);
  await db.exec(BEFORE);
  if (fixed) await db.exec(MIGRATION);
  const one = async (q, p) => Object.values((await db.query(q, p)).rows[0])[0];
  const gym = await one("INSERT INTO public.gym_profiles(subscription_tier, subscription_start_date, subscription_expiry_date) VALUES ($1,'2026-12-01',$2) RETURNING id", [tier, expiry]);
  const plan = {};
  for (const [t, d] of [["Quarterly", 90], ["HalfYearly", 180], ["Yearly", 365]])
    plan[t] = await one("INSERT INTO public.subscription_plans(plan_type,duration_days) VALUES ($1,$2) RETURNING id", [t, d]);
  return {
    db, one, gym,
    day: (d) => db.query("UPDATE public.test_clock SET t = $1", [at(d)]),
    buy: (token, exp, { linked, type = "Quarterly", g = gym, state = "ACTIVE" } = {}) => fixed
      ? one("SELECT public.apply_google_play_purchase($1,$2,'prod',$3,null,null,'o1',$4,$5,true,$6)::text", [g, plan[type], token, S(state), at(exp), linked ?? null])
      : one("SELECT public.apply_google_play_purchase($1,$2,'prod',$3,null,null,'o1',$4,$5,true)::text", [g, plan[type], token, S(state), at(exp)]),
    note: (token, state, exp) => one("SELECT public.sync_google_play_purchase($1,$2,$3,true)", [token, S(state), exp && at(exp)]),
    refund: (token) => one("SELECT public.sync_google_play_purchase($1,null,null,null,true)", [token]),
    ends: () => one("SELECT subscription_expiry_date::text FROM public.gym_profiles WHERE id=$1", [gym]),
  };
}
const trial = { expiry: "2027-01-30", today: "2027-01-10" }; // 20 trial days left

test("BEFORE the fix: buying wipes trial days, and so does a later notification", async () => {
  const w = await world({ ...trial, fixed: false });
  await w.buy("A", "2027-04-10");
  assert.equal(await w.ends(), "2027-04-10"); // 20 days lost
  await w.db.exec("UPDATE public.gym_profiles SET subscription_expiry_date='2027-04-30'"); // as if only apply_* were fixed
  await w.note("A", "ACTIVE", "2027-04-10");
  assert.equal(await w.ends(), "2027-04-10"); // undone
});

test("BEFORE the fix: the owner's 2053 date would shrink to three months", async () => {
  const w = await world({ expiry: "2053-05-16", today: "2026-12-23", fixed: false });
  await w.buy("A", "2027-03-23");
  assert.equal(await w.ends(), "2027-03-23");
});

test("owner's 2053 date is kept and grows by the 90 bought days", async () => {
  const w = await world({ expiry: "2053-05-16", today: "2026-12-23" });
  assert.equal(await w.buy("A", "2027-03-23"), "2053-08-14");
});

test("trial days are kept; repeats and app restores add nothing", async () => {
  const w = await world(trial);
  assert.equal(await w.buy("A", "2027-04-10"), "2027-04-30");
  for (let i = 0; i < 3; i++) {
    assert.equal(await w.note("A", "ACTIVE", "2027-04-10"), "UNCHANGED");
    assert.equal(await w.buy("A", "2027-04-10"), "2027-04-30");
  }
  await w.day("2027-02-15");
  await w.note("A", "ACTIVE", "2027-04-10");
  assert.equal(await w.ends(), "2027-04-30");
  assert.equal(await w.one("SELECT subscription_tier FROM public.gym_profiles"), "Quarterly");
});

test("a gym whose trial already ended gets exactly what it bought", async () => {
  const w = await world({ expiry: "2026-12-20", today: "2027-01-10" });
  assert.equal(await w.buy("A", "2027-04-10"), "2027-04-10");
  assert.equal(await w.one("SELECT subscription_start_date::text FROM public.gym_profiles"), "2027-01-10");
});

test("trial ending today, and a gym with no date at all", async () => {
  assert.equal(await (await world({ expiry: "2027-01-10", today: "2027-01-10" })).buy("A", "2027-04-10"), "2027-04-10");
  assert.equal(await (await world({ expiry: null, today: "2027-01-10" })).buy("A", "2027-04-10"), "2027-04-10");
});

test("auto-renewal: each renewal adds its period once, bonus days are not added again", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-10");
  assert.equal(await w.note("A", "ACTIVE", "2027-07-10"), "EXTENDED");
  await w.note("A", "ACTIVE", "2027-07-10");
  assert.equal(await w.ends(), "2027-07-30"); // still exactly 20 days after Google's date
  await w.day("2027-07-11"); // notification a day late
  await w.note("A", "ACTIVE", "2027-10-10");
  assert.equal(await w.ends(), "2027-10-30");
});

test("late renewal notice for a gym without spare days", async () => {
  const w = await world({ expiry: "2027-01-01", today: "2027-01-10" });
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-12");
  await w.note("A", "ACTIVE", "2027-07-10");
  assert.equal(await w.ends(), "2027-07-10");
});

test("an out-of-date 'active' notice never shortens access", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-10");
  await w.note("A", "ACTIVE", "2027-07-10");
  await w.note("A", "ACTIVE", "2027-04-10");
  await w.note("A", "ACTIVE", "2027-07-10");
  assert.equal(await w.ends(), "2027-07-30");
});

test("cancel: paid days and trial days both run out in full", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-02-01");
  assert.equal(await w.note("A", "CANCELED", "2027-04-10"), "CANCELLED_KEEPS_ACCESS");
  await w.day("2027-04-11");
  await w.note("A", "EXPIRED", "2027-04-10");
  await w.note("A", "EXPIRED", "2027-04-10");
  assert.equal(await w.ends(), "2027-04-30");
});

test("cancel then undo in the Play Store (same purchase) changes nothing", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.note("A", "CANCELED", "2027-04-10");
  await w.note("A", "ACTIVE", "2027-04-10");
  assert.equal(await w.ends(), "2027-04-30");
});

for (const order of ["refund notice first", "revoked notice first"]) {
  test(`refund: only the refunded plan's days go, trial days stay (${order})`, async () => {
    const w = await world(trial);
    await w.buy("A", "2027-04-10");
    await w.day("2027-01-13");
    if (order === "refund notice first") {
      assert.equal(await w.refund("A"), "REVOKED");
      await w.note("A", "EXPIRED", "2027-01-13");
    } else {
      await w.note("A", "EXPIRED", "2027-01-13");
      await w.refund("A");
    }
    await w.refund("A");
    assert.equal(await w.ends(), "2027-02-02"); // 20 days left, as on purchase day
  });
}

test("refund with no other days stops access at once, as today", async () => {
  const w = await world({ expiry: "2027-01-01", today: "2027-01-10" });
  await w.buy("A", "2027-04-10");
  await w.day("2027-01-13");
  await w.refund("A");
  assert.equal(await w.ends(), "2027-01-12");
});

test("a refunded purchase cannot be restored, but a later paid renewal counts", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-01-13");
  await w.refund("A");
  await assert.rejects(w.buy("A", "2027-04-10"), /SUBSCRIPTION_NOT_ACTIVE/);
  await w.note("A", "ACTIVE", "2027-04-10");
  assert.equal(await w.ends(), "2027-02-02");
  await w.day("2027-04-10");
  await w.note("A", "ACTIVE", "2027-07-10");
  assert.equal(await w.ends(), "2027-07-10");
});

test("refund of an old finished purchase does not touch a newer one", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-11");
  await w.note("A", "EXPIRED", "2027-04-10");
  assert.equal(await w.buy("B", "2027-07-11"), "2027-07-30"); // 19 spare days left + 91 bought
  await w.refund("A");
  assert.equal(await w.ends(), "2027-07-30");
});

for (const order of ["purchase first", "old plan's end notice first"]) {
  test(`plan switch through Google: leftover paid time counted once (${order})`, async () => {
    const w = await world(trial);
    await w.buy("A", "2027-04-10"); // ends 30 Apr = Google date + 20
    await w.day("2027-02-10");
    // Google credits A's leftover time, so B runs to 25 Aug
    if (order === "old plan's end notice first") await w.note("A", "EXPIRED", "2027-02-10");
    assert.equal(await w.buy("B", "2027-08-25", { linked: "A", type: "HalfYearly" }), "2027-09-14");
    await w.note("A", "EXPIRED", "2027-02-10");
    await w.note("A", "EXPIRED", "2027-04-10"); // even if Google still shows A's old date
    await w.buy("B", "2027-08-25", { linked: "A", type: "HalfYearly" });
    await w.note("B", "ACTIVE", "2027-08-25");
    assert.equal(await w.ends(), "2027-09-14"); // Google date + the same 20 days
  });
}

test("switch without spare days follows Google's date exactly", async () => {
  const w = await world({ expiry: "2027-01-01", today: "2027-01-10" });
  await w.buy("A", "2027-04-10");
  await w.day("2027-02-10");
  assert.equal(await w.buy("B", "2027-08-25", { linked: "A" }), "2027-08-25");
});

test("two separate purchases (not a Google switch): both are paid, both count", async () => {
  const w = await world({ expiry: "2027-01-01", today: "2027-01-10" });
  await w.buy("A", "2027-04-10");
  await w.day("2027-02-09"); // 60 days of A left
  assert.equal(await w.buy("B", "2027-08-08", { type: "HalfYearly" }), "2027-10-07"); // +180
  await w.day("2027-04-10");
  await w.note("A", "ACTIVE", "2027-07-10"); // A renews too: +91
  assert.equal(await w.ends(), "2028-01-06");
});

test("failed payment: grace, hold, then recovery does not repeat used days", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-10");
  await w.note("A", "IN_GRACE_PERIOD", "2027-04-17");
  assert.equal(await w.ends(), "2027-05-07");
  await w.day("2027-04-17");
  await w.note("A", "ON_HOLD", "2027-04-10");
  assert.equal(await w.ends(), "2027-05-07");
  await w.day("2027-04-27"); // 10 spare days left when the card works again
  await w.note("A", "ACTIVE", "2027-07-27");
  assert.equal(await w.ends(), "2027-08-06");
});

test("payment recovered inside grace adds up to one normal period", async () => {
  const w = await world(trial);
  await w.buy("A", "2027-04-10");
  await w.day("2027-04-11");
  await w.note("A", "IN_GRACE_PERIOD", "2027-04-17");
  await w.note("A", "ACTIVE", "2027-07-10");
  assert.equal(await w.ends(), "2027-07-30");
});

test("guards: unknown token, other gym's token, inactive purchase, pending payment", async () => {
  const w = await world(trial);
  assert.equal(await w.note("nope", "ACTIVE", "2027-04-10"), "UNKNOWN_TOKEN");
  await w.buy("A", "2027-04-10");
  const g = await w.one("INSERT INTO public.gym_profiles DEFAULT VALUES RETURNING id");
  await assert.rejects(w.buy("A", "2027-04-10", { g }), /TOKEN_ALREADY_USED/);
  await assert.rejects(w.buy("C", "2027-04-10", { state: "EXPIRED" }), /SUBSCRIPTION_NOT_ACTIVE/);
  await assert.rejects(w.buy("C", "2027-01-01"), /SUBSCRIPTION_NOT_ACTIVE/);
  await w.buy("D", "2027-05-10", { g, linked: "A" }); // another gym's token must not be closed
  assert.equal(await w.note("A", "PENDING", "2027-09-10"), "IGNORED");
  assert.equal(await w.ends(), "2027-04-30");
});

test("today's deployed app call (10 named values) still works; only the server may call", async () => {
  const w = await world(trial);
  const r = await w.one(`SELECT public.apply_google_play_purchase(p_gym_profile_id=>$1,p_plan_id=>null,p_product_id=>'p',
    p_purchase_token=>'A',p_base_plan_id=>null,p_offer_id=>null,p_order_id=>null,p_state=>'SUBSCRIPTION_STATE_ACTIVE',
    p_expiry=>'2027-04-10 12:00+05:30',p_auto_renewing=>true)::text`, [w.gym]);
  assert.equal(r, "2027-04-30");
  const { rows } = await w.db.query(`SELECT r, p.proname, has_function_privilege(r, p.oid, 'execute') ok
    FROM pg_proc p, unnest(ARRAY['anon','authenticated','service_role']) r WHERE p.proname LIKE '%google_play_purchase'`);
  assert.equal(rows.length, 6); // exactly one version of each function
  for (const x of rows) assert.equal(x.ok, x.r === "service_role", `${x.r} ${x.proname}`);
});
