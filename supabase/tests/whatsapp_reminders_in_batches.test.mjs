// Runs the real migration and the real whatsapp-daily-check code against a throwaway in-memory
// Postgres (PGlite) and a pretend WhatsApp. Never touches the live database or sends a message.
//   cd "$(mktemp -d)" && npm init -y && npm i @electric-sql/pglite
//   PGLITE_DIR=$PWD FUNCTION=<path to whatsapp-daily-check/index.ts> node --test <this file>
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

globalThis.WebSocket ??= class {};
const here = createRequire(import.meta.url);
const { PGlite } = await import(pathToFileURL(createRequire(`${process.env.PGLITE_DIR}/x.js`).resolve("@electric-sql/pglite")).href);
const { createClient } = here("@supabase/supabase-js");
const ts = here("typescript");
const MIGRATION = readFileSync(new URL("../migrations/20261223010000_whatsapp_reminders_in_batches.sql", import.meta.url), "utf8");

// The same columns, defaults, statuses and unique rule as the live database.
const TABLES = `set timezone = 'Asia/Kolkata';
  create role anon; create role authenticated; create role service_role bypassrls;
  create table gym_profiles (id uuid primary key default gen_random_uuid(), subscription_expiry_date date, n int);
  create table members (id uuid primary key default gen_random_uuid(), gym_profile_id uuid not null, status text default 'Active', n int);
  create table member_subscriptions (id uuid primary key default gen_random_uuid(), member_id uuid not null, gym_profile_id uuid not null,
    start_date date not null, expiry_date date not null, final_amount numeric not null, is_active boolean default true, created_at timestamptz default now());
  create table member_payments (id uuid primary key default gen_random_uuid(), subscription_id uuid not null, amount_paid numeric not null);
  create table whatsapp_templates (gym_profile_id uuid not null, template_type text not null, meta_template_name text, is_active boolean default true);
  create table message_logs (id uuid primary key default gen_random_uuid(), member_id uuid, message_type text, occasion_key text,
    status text not null default 'Pending' check (status in ('Pending','Sent','Delivered','Failed')), created_at timestamptz not null default now());
  create unique index message_logs_occasion_key_once on message_logs (occasion_key) where status in ('Pending','Sent','Delivered') and occasion_key is not null;
  create index idx_message_logs_occasion on message_logs (occasion_key, status);
  create index on member_subscriptions (expiry_date); create index on member_subscriptions (start_date) where is_active;
  create index on member_subscriptions (member_id); create index on member_payments (subscription_id);
  create index on whatsapp_templates (gym_profile_id, template_type, meta_template_name) where is_active;`;
const TEMPLATES = [["plan_expiring", "member_plan_expiry_in_3_days"], ["plan_expiring", "member_plan_expiring_today"],
  ["plan_expired", "member_plan_overdue_notice"], ["payment_reminder", "member_payment_pending_reminder"]];
const NOW = "2026-12-23 10:00+05:30"; // the clock used for the rules

async function world() {
  const db = new PGlite();
  await db.exec(TABLES);
  await db.exec(MIGRATION);
  const one = async (sql, args) => Object.values((await db.query(sql, args)).rows[0])[0];
  return {
    db, one,
    gym: async (expiry = "2027-06-01") => {
      const id = await one("insert into gym_profiles (subscription_expiry_date) values ($1) returning id", [expiry]);
      for (const [type, name] of TEMPLATES) await db.query("insert into whatsapp_templates values ($1,$2,$3,true)", [id, type, name]);
      return id;
    },
    member: async (gym, { start = "2026-10-01", end, due = 0, status = "Active", active = true, added = "2026-10-01" }) => {
      const m = await one("insert into members (gym_profile_id, status) values ($1,$2) returning id", [gym, status]);
      const s = await one(`insert into member_subscriptions (member_id, gym_profile_id, start_date, expiry_date, final_amount, is_active, created_at)
        values ($1,$2,$3,$4,1000,$5,$6) returning id`, [m, gym, start, end, active, added]);
      if (due < 1000) await db.query("insert into member_payments (subscription_id, amount_paid) values ($1,$2)", [s, 1000 - due]);
      return { m, s };
    },
    due: async (now = NOW) => (await db.query("select * from due_whatsapp_reminders(1000, $1)", [now])).rows,
    log: (key, status, at) => db.query("insert into message_logs (occasion_key, status, created_at) values ($1,$2,$3)", [key, status, at]),
  };
}

test("the right people get the right reminder", async () => {
  const w = await world();
  const g = await w.gym();
  const in3 = await w.member(g, { end: "2026-12-26" }), today = await w.member(g, { end: "2026-12-23" });
  const ago2 = await w.member(g, { end: "2026-12-21" }), owes = await w.member(g, { start: "2026-12-08", end: "2027-01-08", due: 400 });
  await w.member(g, { start: "2026-12-08", end: "2027-01-08" }); // paid in full
  for (const end of ["2026-12-25", "2026-12-24", "2026-12-22", "2026-12-20"]) await w.member(g, { end });
  // The occasion keys must stay as they were, or members would get today's message twice on the day this goes live.
  assert.deepEqual((await w.due()).map((r) => r.occasion_key).sort(), [
    `payment_pending_day15_${owes.s}`, `plan_expired_day2_${ago2.s}_2026-12-21`,
    `plan_expiring_day0_${today.s}_2026-12-23`, `plan_expiring_day3_${in3.s}_2026-12-26`].sort());
  const row = (await w.due()).find((r) => r.member_id === in3.m);
  assert.deepEqual([row.gym_profile_id, row.subscription_id, row.template_type, row.meta_template_name],
    [g, in3.s, "plan_expiring", "member_plan_expiry_in_3_days"]);
});

test("people who should not hear from us don't", async () => {
  const w = await world();
  const g = await w.gym();
  await w.member(g, { end: "2026-12-23", status: "Inactive" });
  await w.member(g, { end: "2026-12-23", active: false });
  await w.member(g, { end: "2026-12-23", added: "2026-12-23 09:30+05:30" }); // an old member added this morning
  const renewed = await w.member(g, { end: "2026-12-23" });
  await w.db.query("insert into member_subscriptions (member_id, gym_profile_id, start_date, expiry_date, final_amount) values ($1,$2,'2026-12-23','2027-01-23',0)", [renewed.m, g]);
  await w.member(await w.gym("2026-12-22"), { end: "2026-12-23" }); // this gym's GymScribe plan has ended
  await w.member(await w.gym(null), { end: "2026-12-23" });
  const off = await w.gym();
  await w.db.query("update whatsapp_templates set is_active = false where gym_profile_id = $1", [off]);
  await w.member(off, { end: "2026-12-23" });
  assert.deepEqual(await w.due(), []);
  await w.member(await w.gym("2026-12-23"), { end: "2026-12-23" }); // a gym's last day still works
  await w.member(g, { end: "2026-12-23", added: "2026-12-23 08:59+05:30" });
  assert.equal((await w.due()).length, 2);
});

test("sent once, and failures get three tries 15 minutes apart", async () => {
  const w = await world();
  const g = await w.gym();
  await w.member(g, { end: "2026-12-23" });
  const key = (await w.due())[0].occasion_key;
  await w.log(key, "Failed", "2026-12-23 09:50+05:30");
  assert.equal((await w.due()).length, 0, "too soon");
  assert.equal((await w.due("2026-12-23 10:06+05:30")).length, 1, "second try");
  await w.log(key, "Failed", "2026-12-23 10:06+05:30");
  assert.equal((await w.due("2026-12-23 10:22+05:30")).length, 1, "third try");
  await w.log(key, "Failed", "2026-12-23 10:22+05:30");
  assert.equal((await w.due("2026-12-23 11:00+05:30")).length, 0, "no fourth");
  for (const status of ["Pending", "Sent", "Delivered"]) {
    const x = await world();
    await x.member(await x.gym(), { end: "2026-12-23" });
    await x.log((await x.due())[0].occasion_key, status, NOW);
    assert.equal((await x.due()).length, 0, status);
  }
});

test("only the server can ask who is due", async () => {
  const w = await world();
  for (const role of ["anon", "authenticated", "service_role"])
    assert.equal(await w.one(`select has_function_privilege('${role}', 'due_whatsapp_reminders(integer, timestamptz)', 'execute')`), role === "service_role");
});

/** The real job code, wired to this database and a pretend whatsapp-send that keeps the real one's duplicate rule. */
async function job(w, whatsapp) {
  let busy = 0;
  const seen = { most: 0, calls: 0 };
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", async () => {
      const reply = (value, status = 200) => { res.statusCode = status; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(value)); };
      try {
        const input = JSON.parse(body);
        if (req.url.includes("/rpc/due_whatsapp_reminders")) return reply((await w.db.query("select * from due_whatsapp_reminders($1)", [input.p_limit])).rows);
        seen.calls++; seen.most = Math.max(seen.most, ++busy);
        try {
          const claim = await w.db.query(`insert into message_logs (member_id, message_type, occasion_key) values ($1,$2,$3)
            on conflict do nothing returning id`, [input.member_id, input.template_type, input.occasion_key]);
          if (!claim.rows.length) return reply({ skipped: true });
          const error = await whatsapp?.(seen.calls, input);
          await w.db.query("update message_logs set status = $2 where id = $1", [claim.rows[0].id, error ? "Failed" : "Sent"]);
          return error ? reply({ error: "whatsapp_api_error", detail: { error: { code: error } } }, 502) : reply({ success: true });
        } finally { busy--; }
      } catch (err) { reply({ error: String(err) }, 500); }
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let handler;
  globalThis.Deno = { serve: (h) => (handler = h), env: { get: (k) => ({ SUPABASE_URL: `http://127.0.0.1:${server.address().port}`, SUPABASE_SERVICE_ROLE_KEY: "k", INTERNAL_FUNCTION_SECRET: "s" })[k] } };
  globalThis.__createClient = createClient;
  const source = readFileSync(process.env.FUNCTION, "utf8").replace(/import \{ createClient \}.*\n/, "const createClient = globalThis.__createClient;\n");
  const js = ts.transpileModule(source, { compilerOptions: { module: "esnext", target: "es2022" } }).outputText;
  const log = console.log;
  await import(`data:text/javascript,${encodeURIComponent(`${js}\n// ${Math.random()}`)}`);
  return {
    seen, close: () => { server.closeAllConnections(); server.close(); },
    run: async (secret = "s") => {
      console.log = () => {};
      try { const r = await handler(new Request("http://x", { method: "POST", headers: { "x-internal-secret": secret } })); return { status: r.status, ...(await r.json()) }; }
      finally { console.log = log; }
    },
  };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const realDay = (w, n) => w.one("select (current_date + $1::int)::text", [n]);

test("ten go out together, and one that breaks doesn't stop the rest", async () => {
  const w = await world();
  const g = await w.gym("2999-01-01");
  const end = await realDay(w, 0);
  for (let i = 0; i < 100; i++) await w.member(g, { end, start: "2026-01-01", added: "2026-01-01" });
  const j = await job(w, async (n) => { await wait(300); return n === 5 ? 131026 : null; });
  const begin = Date.now();
  const result = await j.run();
  assert.deepEqual([result.sent, result.failed, result.left_for_next_run], [99, 1, 0]);
  assert.equal(j.seen.most, 10);
  assert.ok(Date.now() - begin < 10_000, "one by one would take 30 seconds");
  j.close();
});

test("a WhatsApp limit stops the run, a stranger is refused, and two runs at once send no duplicates", async () => {
  const w = await world();
  const g = await w.gym("2999-01-01");
  const end = await realDay(w, 3);
  for (let i = 0; i < 60; i++) await w.member(g, { end, start: "2026-01-01", added: "2026-01-01" });
  let limited = true;
  const j = await job(w, async (n) => (limited && n > 15 ? 130429 : null));
  assert.equal((await j.run("wrong")).status, 401);
  assert.equal(j.seen.calls, 0);
  const first = await j.run();
  assert.equal(first.stopped_by_limit, true);
  assert.ok(first.failed <= 10, "only those already on their way fail");
  assert.ok(first.left_for_next_run >= 30);
  limited = false;
  await Promise.all([j.run(), j.run()]);
  await w.db.exec("update message_logs set created_at = created_at - interval '20 minutes'");
  await j.run();
  assert.equal(await w.one("select count(*)::int from message_logs where status = 'Sent'"), 60);
  assert.equal(await w.one("select count(distinct occasion_key)::int from message_logs where status = 'Sent'"), 60);
  j.close();
});

test("1,000 gyms with 200 members each: everyone due is messaged once", async (t) => {
  const w = await world();
  await w.db.exec(`
    insert into gym_profiles (subscription_expiry_date, n) select current_date + 100, g from generate_series(1, 1000) g;
    insert into whatsapp_templates select id, x.a, x.b, true from gym_profiles, (values ${TEMPLATES.map(([a, b]) => `('${a}','${b}')`)}) x(a, b);
    insert into members (gym_profile_id, n) select g.id, i from gym_profiles g, generate_series(1, 200) i;
    insert into member_subscriptions (member_id, gym_profile_id, start_date, expiry_date, final_amount, created_at)
      select id, gym_profile_id, current_date + (n % 30) - 32, current_date + (n % 30) - 2, 0, now() - interval '40 days' from members;
    analyze;`);
  const expected = await w.one("select count(*)::int from member_subscriptions where expiry_date - current_date in (3, 0, -2)");
  assert.ok(expected > 19000);
  let begin = Date.now();
  assert.equal((await w.db.query("select * from due_whatsapp_reminders(500)")).rows.length, 500);
  t.diagnostic(`finding the next 500 of ${expected}: ${Date.now() - begin} ms`);
  const j = await job(w);
  let runs = 0, last;
  begin = Date.now();
  do { last = await j.run(); runs++; } while (last.due > 0 && runs < 60);
  t.diagnostic(`${runs} runs, ${Date.now() - begin} ms with an instant WhatsApp`);
  assert.equal(await w.one("select count(*)::int from message_logs where status = 'Sent'"), expected);
  assert.equal(await w.one("select count(distinct member_id)::int from message_logs"), expected);
  assert.equal(j.seen.calls, expected);
  assert.ok(j.seen.most <= 10);
  begin = Date.now();
  assert.equal(await w.one("select exists (select 1 from due_whatsapp_reminders(1))"), false);
  t.diagnostic(`checking that nothing is left: ${Date.now() - begin} ms`);
  j.close();
});
