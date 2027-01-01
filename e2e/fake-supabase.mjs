/**
 * A small stand-in for Supabase, kept in memory, for browser tests and demos.
 * It exists because adding a member in the real project sends a real WhatsApp
 * message. It mirrors the database functions the website calls, not all rules.
 *
 * Sign in with any email and the code 123456. Use new@example.com to see the
 * first-time setup, expired@example.com for a gym whose plan has ended, and
 * year@example.com for a 12-month member and three@example.com for a 3-month one, who can buy a website.
 */
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.FAKE_SUPABASE_PORT ?? 54329);
const DAY = 86_400_000;
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
const addMonths = (date, n) => {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
};
/** Training counts days in India, like the real database. */
const indiaToday = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const mondayOf = (date) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
const trainingRow = (user, member, fields) => ({
  id: randomUUID(), gym_profile_id: user.gym.id, member_id: member.id, trainer: null, session_time: null, changes: {}, stopped_at: null,
  created_at: new Date().toISOString(), marks: {}, ...fields, end_date: addDays(mondayOf(fields.start_date), fields.weeks * 7 - 1),
});
/** Three members in training today, whatever day it is, and one who finished. */
function addTraining(user) {
  const now = indiaToday();
  const free = (new Date(now).getUTCDay() + 2) % 7; // the rest day is never today
  const titles = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Cardio", "Full body"];
  const moves = [["Warm-up", "10 min"], ["Bench press", "4 × 10"], ["Shoulder press", "3 × 12"], ["Plank", "3 × 30 sec"]].map(([name, amount]) => ({ name, amount }));
  const week = titles.map((title, i) => (i === free ? { title: "", moves: [] } : { title, moves }));
  const plan = (index, name, trainer, session_time, ago, weeks, skipped) => {
    const row = trainingRow(user, user.members[index], { name, trainer, session_time, start_date: addDays(mondayOf(now), -7 * ago), weeks, week });
    for (let day = row.start_date, n = 0; day < now && day <= row.end_date; day = addDays(day, 1)) {
      if (week[(new Date(day).getUTCDay() + 6) % 7].title) row.marks[day] = ++n % skipped !== 0;
    }
    user.training.push(row);
  };
  plan(0, "Muscle gain", "Coach Ravi", "06:30:00", 1, 8, 5);
  plan(1, "Weight loss", "Coach Ravi", "07:30:00", 3, 4, 3);
  plan(2, "Beginner", "Coach Anil", "18:00:00", 2, 12, 9);
  plan(3, "Weight loss", "Coach Anil", null, 7, 6, 4);
}
const trainingOf = (u, id, live = true) => u.training.find((t) => t.id === id && !(live && t.stopped_at)) ?? (() => { throw fail("TRAINING_NOT_FOUND"); })();

const fail = (message, status = 400) => Object.assign(new Error(message), { status });

const users = new Map();
const files = new Map();

function createGym(user, fields, daysLeft) {
  const id = randomUUID();
  user.gym = {
    id, user_id: user.id, email: user.email, gym_name: "", owner_name: "", phone: "", address: null, city: null,
    latitude: null, longitude: null, logo_primary_url: null, logo_secondary_url: null, signature_url: null,
    invoice_footer_note: null, is_profile_complete: true, subscription_tier: "Trial",
    subscription_start_date: addDays(today(), Math.min(0, daysLeft - 7)), subscription_expiry_date: addDays(today(), daysLeft),
    created_at: new Date().toISOString(), updated_at: null, ...fields,
  };
  Object.assign(user, { plans: [], members: [], subs: [], payments: [], training: [] });
}

function addPlan(user, plan_name, duration_months, price) {
  const plan = {
    id: randomUUID(), gym_profile_id: user.gym.id, plan_name, duration_months, price, description: null,
    is_active: true, plan_number: user.plans.length + 1, created_at: null, updated_at: null,
  };
  user.plans.push(plan);
  return plan;
}

function addSub(user, member, plan, start, discount, paid, paidOn = start) {
  user.subs.filter((s) => s.member_id === member.id).forEach((s) => (s.is_active = false));
  const sub = {
    id: randomUUID(), member_id: member.id, gym_profile_id: user.gym.id, gym_plan_id: plan.id, plan_name: plan.plan_name,
    start_date: start, expiry_date: addMonths(start, plan.duration_months), total_amount: plan.price,
    discount_amount: discount, final_amount: plan.price - discount, is_active: true,
    kind: "plan", concession_amount: 0, concession_date: null, gym_plan_id: plan.id,
  };
  user.subs.push(sub);
  if (paid > 0) addPayment(user, sub, paid, paidOn);
  return sub;
}

const addPayment = (user, sub, amount_paid, payment_date) =>
  user.payments.push({
    id: randomUUID(), subscription_id: sub.id, member_id: sub.member_id, gym_profile_id: user.gym.id, amount_paid, payment_date,
  });

function createUser(email) {
  const user = { id: randomUUID(), email };
  users.set(email, user);
  if (email.startsWith("new")) return user;
  createGym(
    user,
    {
      gym_name: "Iron Temple Fitness", owner_name: "Test Owner", phone: "9000000000", address: "42 Example Street",
      city: "Bengaluru", invoice_footer_note: "Thank you for training with us.",
    },
    email.startsWith("expired") ? -3 : email.startsWith("year") ? 340 : email.startsWith("three") ? 60 : 25,
  );
  if (email.startsWith("three")) Object.assign(user.gym, { yearly: true, paid_plan: "3 Months" });
  if (email.startsWith("year")) Object.assign(user.gym, { yearly: true, paid_plan: "12 Months" });
  const plans = [["1 Month", 1, 1200], ["3 Months", 3, 3000], ["6 Months", 6, 5400], ["12 Months", 12, 9600]].map((p) => addPlan(user, ...p));
  const names = [
    "Rahul Sharma", "Priya Patel", "Arjun Reddy", "Sneha Iyer", "Vikram Singh", "Ananya Gupta", "Karthik Nair", "Meera Joshi",
    "Rohan Deshmukh", "Divya Menon", "Aditya Rao", "Kavya Krishnan", "Imran Khan", "Fatima Sheikh", "Joseph Thomas", "Neha Kulkarni",
    "Suresh Babu", "Lakshmi Narayan", "Manish Agarwal", "Pooja Verma", "Deepak Yadav", "Ritu Bansal", "Harish Chandra", "Asha Pillai",
    "Venkata Satyanarayana Raghunathan Subramaniam",
  ];
  const endsIn = [0, 1, 2, 5, -4, 20, 55, -12, 80, 3, 7, 14, 33, 41, 1, 60, 100, 25, 9, 120, 28, -30, 200, 18, 12];
  names.forEach((name, i) => {
    const plan = plans[i % 4];
    const member = {
      id: randomUUID(), gym_profile_id: user.gym.id, name, phone: String(9000000001 + i),
      gender: ["Male", "Female", "Male", "Female"][i % 4], dob: null, address: null, notes: null, profile_url: null,
      status: "Active", created_at: `${addDays(today(), -150)}T00:00:00Z`, updated_at: null,
    };
    user.members.push(member);
    const start = addMonths(addDays(today(), endsIn[i]), -plan.duration_months);
    const due = i % 6 === 3 ? 800 : 0;
    const sub = addSub(user, member, plan, start, i % 7 === 0 ? 200 : 0, 0);
    sub.expiry_date = addDays(today(), endsIn[i]);
    addPayment(user, sub, sub.final_amount - due, start > today() ? today() : start);
    if (i === 21) {
      member.status = "Inactive";
      sub.is_active = false;
    }
  });
  if (!email.startsWith("notraining")) addTraining(user);
  return user;
}

const paidFor = (u, sub) => u.payments.filter((p) => p.subscription_id === sub.id).reduce((n, p) => n + p.amount_paid, 0);
const dueFor = (u, sub) => sub.final_amount - paidFor(u, sub);
const daysTo = (date) => Math.round((Date.parse(date) - Date.parse(today())) / DAY);
const running = (u, m) => u.subs.find((s) => s.member_id === m.id && s.is_active && s.expiry_date >= today());
const latest = (u, m) => u.subs.filter((s) => s.member_id === m.id).sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))[0];
const statusOf = (u, m) => (m.status === "Inactive" ? "Inactive" : running(u, m) ? "Active" : "Expired");
const active = (u) => {
  if (!u.gym) throw fail("NO_GYM_PROFILE");
  if (u.gym.subscription_expiry_date < today()) throw fail("SUBSCRIPTION_EXPIRED");
};
const phoneOf = (value) => {
  const d = String(value ?? "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  if (!/^\d{10}$/.test(d)) throw fail("INVALID_PHONE: phone must be a 10-digit mobile number");
  return d;
};
const memberOf = (u, id) => u.members.find((m) => m.id === id) ?? (() => { throw fail("MEMBER_NOT_FOUND"); })();
function checkSale(u, a) {
  const plan = u.plans.find((p) => p.id === a.p_gym_plan_id && p.is_active);
  if (!plan) throw fail("PLAN_NOT_FOUND");
  if (a.p_discount > plan.price) throw fail("DISCOUNT_EXCEEDS_PRICE");
  if (a.p_amount_paid > plan.price - a.p_discount) throw fail("PAYMENT_EXCEEDS_AMOUNT");
  return plan;
}
const pendingRows = (u, inactive) =>
  u.subs
    .map((s) => ({ s, m: u.members.find((m) => m.id === s.member_id), due: dueFor(u, s) }))
    .filter(({ m, due }) => due > 0 && (m.status === "Inactive") === inactive)
    .map(({ s, m, due }) => ({
      member_id: m.id, member_name: m.name, member_phone: m.phone, subscription_id: s.id, plan_name: s.plan_name,
      total_amount: s.final_amount, amount_paid: paidFor(u, s), pending_amount: due, expiry_date: s.expiry_date,
    }));
const between = (u, from, to) =>
  u.subs
    .filter((s) => s.is_active && daysTo(s.expiry_date) >= from && daysTo(s.expiry_date) <= to)
    .map((s) => ({ s, m: u.members.find((m) => m.id === s.member_id) }))
    .filter(({ m }) => m.status !== "Inactive")
    .sort((a, b) => a.s.expiry_date.localeCompare(b.s.expiry_date))
    .map(({ s, m }) => ({
      member_id: m.id, member_name: m.name, member_phone: m.phone, plan_name: s.plan_name, expiry_date: s.expiry_date,
      days_remaining: daysTo(s.expiry_date), pending_amount: Math.max(0, dueFor(u, s)),
    }));

/** The razorpay function. A payment counts once the pretend payment window has been used: see e2e/pay.spec.ts. */
function razorpay(u, { action, plan_id, order_id, product }) {
  if (action === "order") {
    if (u.email.startsWith("payoff")) throw Object.assign(fail("off", 503), { body: { error: "PAYMENTS_OFF" } });
    if (product && (product === "website") !== !!u.gym.yearly) throw Object.assign(fail("plan", 409), { body: { error: u.gym.yearly ? "YEARLY_ALREADY" : "YEARLY_NEEDED" } });
    const year = rpc.get_app_plans().find((p) => p.duration_days === 365);
    const plan = product === "website" ? { product, price: 4999, plan_name: "Gym website" }
      : product === "both" ? { ...year, product, price: year.price + 4999 } : rpc.get_app_plans().find((p) => p.plan_id === plan_id);
    u.order = { id: `order_${randomUUID()}`, plan, asked: 0 };
    return { key: "rzp_test_demo", order_id: u.order.id, amount: plan.price * 100, plan_name: plan.plan_name };
  }
  if (order_id !== u.order?.id) return { result: "unknown" };
  u.order.asked++;
  if (["payslow", "payclose"].some((k) => u.email.startsWith(k)) || (u.email.startsWith("paylate") && u.order.asked < 2)) return { result: "waiting" };
  if (!u.order.paid) {
    u.order.paid = true;
    const g = u.gym;
    if (u.order.plan.product) {
      u.website.paid_at = new Date().toISOString();
      if (u.order.plan.product === "website") return { result: "paid" };
    }
    g.yearly = true; // any paid plan
    if (g.subscription_expiry_date < today()) g.subscription_expiry_date = g.subscription_start_date = today();
    g.subscription_expiry_date = addDays(g.subscription_expiry_date, u.order.plan.duration_days);
    g.paid_plan = u.order.plan.plan_name;
  }
  return { result: "paid" };
}

const rpc = {
  get_my_gym_status: (u) => {
    const g = u.gym;
    if (!g) return [{ has_profile: false, days_left: 0, is_expired: false, is_trial: false }];
    const left = daysTo(g.subscription_expiry_date);
    return [{
      has_profile: true, gym_id: g.id, gym_name: g.gym_name, tier: g.paid_plan ? "Paid" : "Trial", start_date: g.subscription_start_date,
      expiry_date: g.subscription_expiry_date, days_left: Math.max(0, left), is_expired: left < 0, is_trial: !g.paid_plan,
      plan_name: g.paid_plan ?? "Free Trial", plan_price: null, plan_duration_days: 7,
    }];
  },
  create_gym_profile: (u, a) => {
    createGym(u, { gym_name: a.p_gym_name, owner_name: a.p_owner_name, phone: a.p_phone, address: a.p_address ?? null }, 7);
    return { gym_id: u.gym.id };
  },
  get_app_plans: () => [["3 Months", 90, 1199], ["6 Months", 180, 2099], ["12 Months", 365, 4000]].map(([plan_name, d, price]) => ({
    plan_id: plan_name, plan_name, duration_days: d, months: Math.round(d / 30), price, price_per_month: Math.round(price / (d / 30)),
  })),
  get_my_website_offer: (u) => {
    const { plan_id: id, plan_name: name, price, duration_days: days } = rpc.get_app_plans().find((p) => p.duration_days === 365);
    return { price: 4999, yearly: !!u.gym?.yearly, plan: { id, name, price, days } };
  },
  save_my_website: (u, a) => {
    active(u);
    const slug = u.website?.paid_at ? u.website.slug : (a.p_slug ?? u.website?.slug ?? null);
    if ([...users.values()].some((o) => o !== u && o.website?.paid_at && a.p_slug && o.website.slug === slug)) throw fail("ADDRESS_TAKEN");
    u.website = { paid_at: null, ...u.website, gym_profile_id: u.gym.id, slug, template: a.p_template, color: a.p_color, content: a.p_content ?? u.website?.content ?? {} };
    return { slug, live: !!u.website.paid_at };
  },
  get_dashboard_summary: (u) => {
    const current = u.members.filter((m) => m.status !== "Inactive");
    const on = (from, to = from) => between(u, from, to).length;
    const [p, ip] = [pendingRows(u, false), pendingRows(u, true)];
    const sum = (rows) => rows.reduce((n, r) => n + r.pending_amount, 0);
    return [{
      total_members: current.length, running_plan_members: current.filter((m) => running(u, m)).length,
      expired_members: current.filter((m) => !running(u, m)).length, expiring_today: on(0), expiring_in_1_day: on(1),
      expiring_in_2_days: on(2), expiring_in_3_days: on(3), expiring_in_7_days: on(0, 7),
      pending_members: new Set(p.map((r) => r.member_id)).size, total_pending: sum(p),
      inactive_members: u.members.length - current.length, inactive_pending_members: ip.length, inactive_pending: sum(ip),
      collected_this_month: u.payments.filter((x) => x.payment_date.slice(0, 7) === today().slice(0, 7)).reduce((n, x) => n + x.amount_paid, 0),
    }];
  },
  get_members_list: (u, a) => {
    const q = (a.p_search ?? "").toLowerCase();
    const rows = u.members
      .map((m) => {
        const s = latest(u, m);
        const membership_status = statusOf(u, m);
        const shown = membership_status === "Inactive" ? null : s;
        return {
          member_id: m.id, name: m.name, phone: m.phone, gender: m.gender, profile_url: m.profile_url,
          plan_name: shown?.plan_name ?? null, start_date: shown?.start_date ?? null, expiry_date: shown?.expiry_date ?? null,
          days_remaining: shown ? daysTo(shown.expiry_date) : null, membership_status, member_status: m.status,
          pending_amount: u.subs.filter((x) => x.member_id === m.id).reduce((n, x) => n + dueFor(u, x), 0),
        };
      })
      .filter((r) => (a.p_status ? r.membership_status === a.p_status : r.membership_status !== "Inactive"))
      .filter((r) => !a.p_gender || r.gender === a.p_gender)
      .filter((r) => r.name.toLowerCase().includes(q) || r.phone.includes(q))
      .sort((x, y) => x.name.localeCompare(y.name));
    const offset = a.p_offset ?? 0;
    return rows.slice(offset, offset + Math.min(a.p_limit ?? 50, 200)).map((r) => ({ ...r, total_count: rows.length }));
  },
  get_members_expiring_between: (u, a) => between(u, a.p_from_days, a.p_to_days),
  get_members_with_pending_payments: (u) => pendingRows(u, false),
  get_inactive_members_with_pending: (u) => pendingRows(u, true),
  get_member_details: (u, a) => {
    const m = memberOf(u, a.p_member_id);
    const status = statusOf(u, m);
    const subs = u.subs.filter((s) => s.member_id === m.id).sort((x, y) => y.start_date.localeCompare(x.start_date));
    const payments = u.payments.filter((p) => p.member_id === m.id).toReversed();
    const billed = subs.reduce((n, s) => n + s.final_amount, 0);
    const paid = payments.reduce((n, p) => n + p.amount_paid, 0);
    const pending = pendingRows(u, m.status === "Inactive").filter((r) => r.member_id === m.id);
    const owes = pending.length > 0;
    return {
      member: { ...m, status },
      summary: { total_billed: billed, total_paid: paid, total_due: billed - paid, payments_count: payments.length },
      subscriptions: subs.map((s) => ({ ...s, amount_paid: paidFor(u, s), pending_amount: dueFor(u, s), payment_status: dueFor(u, s) ? "Partial" : "Paid" })),
      payments,
      actions: {
        membership_status: status, days_remaining: status === "Active" ? daysTo(running(u, m).expiry_date) : null,
        is_overdue: status === "Expired", overdue_days: status === "Expired" ? -daysTo(latest(u, m).expiry_date) : null,
        has_pending: owes, pending_amount: pending.reduce((n, r) => n + r.pending_amount, 0), pending_subscriptions: pending,
        primary_action: owes ? "PAY_PENDING" : { Inactive: "ACTIVATE", Expired: "RENEW", Active: "NONE" }[status],
        can_renew: status !== "Inactive" && !owes, can_activate: status === "Inactive" && !owes, can_make_inactive: status === "Expired",
      },
    };
  },
  add_member: (u, a) => {
    active(u);
    const phone = phoneOf(a.p_phone);
    if (u.members.some((m) => m.phone === phone)) throw fail("PHONE_ALREADY_EXISTS: a member with this phone already exists");
    const plan = checkSale(u, a);
    const member = {
      id: randomUUID(), gym_profile_id: u.gym.id, name: a.p_name, phone, gender: a.p_gender ?? null, dob: a.p_dob ?? null,
      address: a.p_address ?? null, notes: a.p_notes ?? null, profile_url: a.p_photo_url ?? null, status: "Active",
      created_at: new Date().toISOString(), updated_at: null,
    };
    u.members.push(member);
    addSub(u, member, plan, a.p_start_date ?? today(), a.p_discount, a.p_amount_paid, today());
    return { member_id: member.id };
  },
  update_member_details: (u, a) => {
    active(u);
    const m = memberOf(u, a.p_member_id);
    const phone = phoneOf(a.p_phone);
    if (u.members.some((x) => x.phone === phone && x !== m)) throw fail("PHONE_ALREADY_EXISTS: another member already uses it");
    const old = m.profile_url;
    Object.assign(m, {
      name: a.p_name, phone, gender: a.p_gender ?? null, dob: a.p_dob ?? null, address: a.p_address ?? null, notes: a.p_notes ?? null,
      profile_url: a.p_profile_url ?? old,
    });
    return [{ ...m, old_profile_url: a.p_profile_url && old && old !== a.p_profile_url ? old : null }];
  },
  renew_member: (u, a) => {
    active(u);
    const m = memberOf(u, a.p_member_id);
    if (pendingRows(u, m.status === "Inactive").some((r) => r.member_id === m.id)) throw fail("PENDING_PAYMENT: member has a balance");
    const plan = checkSale(u, a);
    const last = running(u, m)?.expiry_date;
    if (a.p_start_date && a.p_start_date < latest(u, m).expiry_date) throw fail("START_BEFORE_PLAN_ENDS: already paid");
    u.subs.filter((s) => s.member_id === m.id).forEach((s) => (s.is_active = false));
    m.status = "Active";
    addSub(u, m, plan, a.p_start_date ?? last ?? today(), a.p_discount, a.p_amount_paid, today());
    return {};
  },
  record_member_payment: (u, a) => {
    active(u);
    const sub = u.subs.find((s) => s.id === a.p_subscription_id);
    if (!sub) throw fail("SUBSCRIPTION_NOT_FOUND");
    if (a.p_amount > dueFor(u, sub)) throw fail("PAYMENT_EXCEEDS_BALANCE");
    addPayment(u, sub, a.p_amount, a.p_payment_date ?? today());
    return {};
  },
  correct_member_payment: (u, a) => {
    active(u);
    const p = u.payments.find((x) => x.id === a.p_payment_id);
    if (!p) throw fail("PAYMENT_NOT_FOUND");
    if (a.p_remove) return void u.payments.splice(u.payments.indexOf(p), 1);
    if (a.p_amount > dueFor(u, u.subs.find((s) => s.id === p.subscription_id)) + p.amount_paid) throw fail("PAYMENT_EXCEEDS_BALANCE");
    Object.assign(p, { amount_paid: a.p_amount, payment_date: a.p_payment_date ?? p.payment_date });
  },
  correct_membership: (u, a) => {
    active(u);
    const s = u.subs.find((x) => x.id === a.p_subscription_id && x.is_active);
    if (!s) throw fail("NOT_CURRENT_MEMBERSHIP");
    const plan = u.plans.find((p) => p.id === (a.p_gym_plan_id ?? s.gym_plan_id));
    const price = a.p_gym_plan_id ? plan.price : s.total_amount;
    if (paidFor(u, s) > price - a.p_discount) throw fail("PAID_MORE_THAN_PLAN");
    Object.assign(s, {
      gym_plan_id: plan.id, plan_name: plan.plan_name, total_amount: price, discount_amount: a.p_discount, final_amount: price - a.p_discount,
      start_date: a.p_start_date, expiry_date: addMonths(a.p_start_date, plan.duration_months),
    });
  },
  undo_renewal: (u, a) => {
    active(u);
    const s = u.subs.find((x) => x.id === a.p_subscription_id);
    u.payments = u.payments.filter((p) => p.subscription_id !== s.id);
    u.subs.splice(u.subs.indexOf(s), 1);
    latest(u, { id: s.member_id }).is_active = true;
  },
  toggle_member_status: (u, a) => {
    const m = memberOf(u, a.p_member_id);
    if (m.status === "Inactive") throw fail("PLAN_REQUIRED: choose a gym plan");
    if (running(u, m)) throw fail("ACTIVE_PLAN_RUNNING: this member still has days left");
    u.subs.filter((s) => s.member_id === m.id).forEach((s) => (s.is_active = false));
    m.status = "Inactive";
    return m;
  },
  mark_member_left: (u, a) => {
    active(u);
    const m = memberOf(u, a.p_member_id);
    if (m.status === "Inactive") throw fail("ALREADY_LEFT");
    if (running(u, m)) throw fail("ACTIVE_PLAN_RUNNING");
    if (a.p_last_day) {
      const [charge, paid] = [a.p_extra_amount ?? 0, a.p_amount_paid ?? 0];
      const last = latest(u, m);
      if (a.p_last_day <= last.expiry_date || a.p_last_day > today()) throw fail("INVALID_LAST_DAY");
      if (paid > charge) throw fail("PAYMENT_EXCEEDS_AMOUNT");
      const sub = {
        ...last, id: randomUUID(), plan_name: "Extra days", start_date: last.expiry_date, expiry_date: a.p_last_day,
        total_amount: charge, discount_amount: 0, final_amount: charge, is_active: false, kind: "extra_days",
        concession_amount: 0, concession_date: null,
      };
      u.subs.push(sub);
      if (paid > 0) addPayment(u, sub, paid, today());
    }
    return rpc.toggle_member_status(u, a);
  },
  rejoin_member: (u, a) => {
    active(u);
    const m = memberOf(u, a.p_member_id);
    if (m.status !== "Inactive") throw fail("NOT_LEFT");
    const owed = u.subs.filter((s) => s.member_id === m.id && dueFor(u, s) > 0);
    if (owed.some((s) => s.kind === "plan")) throw fail("PENDING_PAYMENT");
    let left = a.p_extra_paid;
    if (left > owed.reduce((n, s) => n + dueFor(u, s), 0)) throw fail("PAYMENT_EXCEEDS_BALANCE");
    checkSale(u, a);
    for (const s of owed) {
      const due = dueFor(u, s);
      const pay = Math.min(left, due);
      left -= pay;
      if (pay < due) {
        s.final_amount -= due - pay;
        s.concession_amount += due - pay;
        s.concession_date = today();
      }
      if (pay > 0) addPayment(u, s, pay, today());
    }
    return rpc.renew_member(u, a);
  },
  save_training_plan: (u, a) => {
    active(u);
    const old = a.p_plan_id && trainingOf(u, a.p_plan_id);
    const member = memberOf(u, old ? old.member_id : a.p_member_id);
    if (!old && member.status === "Inactive") throw fail("TRAINING_MEMBER_LEFT");
    if (!a.p_name || !a.p_start_date || !(a.p_weeks >= 1 && a.p_weeks <= 52) || a.p_week.length !== 7) throw fail("TRAINING_INVALID");
    if (!a.p_week.some((d) => d.title)) throw fail("TRAINING_EMPTY");
    if (u.training.some((t) => t.member_id === member.id && t !== old && !t.stopped_at && t.end_date >= indiaToday())) throw fail("TRAINING_RUNNING");
    const time = a.p_session_time ? `${a.p_session_time}:00` : null;
    const row = trainingRow(u, member, {
      ...old, name: a.p_name, trainer: a.p_trainer ?? null, session_time: time, start_date: a.p_start_date, weeks: a.p_weeks, week: a.p_week,
    });
    if (old) Object.assign(old, row);
    else u.training.push(row);
    return row.id;
  },
  save_training_week: (u, a) => {
    active(u);
    const t = trainingOf(u, a.p_plan_id);
    if (!(a.p_number >= 1 && a.p_number <= t.weeks)) throw fail("TRAINING_INVALID");
    if (a.p_week) t.changes[a.p_number] = a.p_week;
    else delete t.changes[a.p_number];
  },
  mark_training: (u, a) => {
    active(u);
    const t = trainingOf(u, a.p_plan_id, false);
    if (a.p_day < t.start_date || a.p_day > t.end_date || a.p_day > indiaToday()) throw fail("TRAINING_DAY");
    if (a.p_done == null) delete t.marks[a.p_day];
    else t.marks[a.p_day] = a.p_done;
  },
  stop_training: (u, a) => {
    active(u);
    trainingOf(u, a.p_plan_id).stopped_at = new Date().toISOString();
  },
  delete_account: (u) => void users.delete(u.email),
};

/** What anyone can see of a gym that has paid for its website. */
function publicWebsite(slug) {
  const u = [...users.values()].find((o) => o.website?.paid_at && o.website.slug === slug);
  if (!u) return null;
  if (daysTo(u.gym.subscription_expiry_date) < -7) return { off: true, gym_name: u.gym.gym_name };
  const { gym_name, phone, address, city } = u.gym;
  const plans = u.plans.filter((p) => p.is_active).sort((a, b) => a.duration_months - b.duration_months).map(({ plan_name, duration_months, price, description }) => ({ plan_name, duration_months, price, description }));
  return { folder: u.gym.id, slug, template: u.website.template, color: u.website.color, content: u.website.content, gym_name, phone, address, city, plans };
}

/** The form on a gym's website, sent by someone who isn't signed in. */
function sendEnquiry(a) {
  const u = [...users.values()].find((o) => o.website?.paid_at && o.website.slug === a.p_slug);
  if (!u || daysTo(u.gym.subscription_expiry_date) < -7) throw fail("ENQUIRY_CLOSED");
  const name = (a.p_name ?? "").trim().replace(/\s+/g, " ").slice(0, 60), phone = (a.p_phone ?? "").replace(/\D/g, "").slice(-10);
  if (!name || !/^[6-9]\d{9}$/.test(phone)) throw fail("ENQUIRY_INVALID");
  u.enquiries ??= [];
  if (u.enquiries.filter((e) => e.phone === phone).length >= 3) throw fail("ENQUIRY_TOO_MANY");
  u.enquiries.unshift({ id: randomUUID(), gym_profile_id: u.gym.id, name, phone, topic: a.p_topic ?? "", plan: a.p_plan ?? "", message: (a.p_message ?? "").trim(), status: "new", created_at: new Date().toISOString() });
}

const trainingRows = (u) => u.training.toReversed().map(({ marks, ...t }) => ({
  ...t, members: (({ name, status }) => ({ name, status }))(memberOf(u, t.member_id)), training_marks: Object.entries(marks).map(([day, done]) => ({ day, done })),
}));
const tables = { training_plans: trainingRows, website_enquiries: (u) => u.enquiries ?? [], gym_websites: (u) => (u.website ? [u.website] : []), gym_profiles: (u) => [u.gym], gym_membership_plans: (u) => u.plans, member_payments: (u) => u.payments, member_subscriptions: (u) => u.subs,
  members: (u) => u.members.map((m) => ({ ...m, gym_profile_id: u.gym.id })), message_logs: () => [] };
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function session(user) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600 };
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.${b64("fake")}`;
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: user.email, user: publicUser(user) };
}
const publicUser = (u) => ({ id: u.id, email: u.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });

function userFrom(req) {
  try {
    const { email } = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url"));
    return users.get(email);
  } catch {
    return undefined;
  }
}

async function handle(req, url, raw) {
  const { pathname: path, searchParams: query } = url;
  const body = () => JSON.parse(raw.toString() || "{}");
  if (path === "/auth/v1/otp") return {};
  if (path === "/auth/v1/verify") {
    const { email, token } = body();
    if (token !== "123456") throw Object.assign(fail("Token has expired or is invalid", 403), { error_code: "otp_expired" });
    return session(users.get(email) ?? createUser(email));
  }
  if (path === "/auth/v1/token" && query.get("grant_type") === "password") {
    const { email, password } = body();
    if (password !== "fake-password") throw Object.assign(fail("Invalid login credentials", 400), { error_code: "invalid_credentials" });
    return session(users.get(email) ?? createUser(email));
  }
  if (path === "/auth/v1/token") return session(users.get(body().refresh_token) ?? createUser(body().refresh_token));
  if (path.startsWith("/fake-file/")) return files.get(decodeURIComponent(path.slice(11))) ?? (() => { throw fail("missing", 404); })();

  const seen = path.startsWith("/storage/v1/object/public/gym_websites/") && files.get(decodeURIComponent(path.slice(26)));
  if (seen) return seen;
  if (path === "/rest/v1/rpc/get_gym_website") return publicWebsite(body().p_slug);
  if (path === "/rest/v1/rpc/send_website_enquiry") return sendEnquiry(body()) ?? null;
  // Only for tests: how many days the gym's plan has left.
  if (path === "/fake/days-left") return void (users.get(body().email).gym.subscription_expiry_date = addDays(today(), body().days));

  const user = userFrom(req);
  if (path === "/auth/v1/logout") return {};
  if (!user) throw fail("JWT expired", 401);
  if (path === "/auth/v1/user") return publicUser(user);
  if (path === "/functions/v1/razorpay") return razorpay(user, body());
  if (path.startsWith("/rest/v1/rpc/")) return rpc[path.slice(13)](user, body()) ?? null;

  if (path.startsWith("/rest/v1/")) {
    const rows = tables[path.slice(9)](user).filter((row) =>
      [...query].every(([k, v]) => {
        const value = String(row?.[k]);
        if (v.startsWith("eq.")) return value === v.slice(3);
        if (v.startsWith("gte.")) return value >= v.slice(4);
        return true;
      }),
    );
    if (req.method === "DELETE") {
      // Like the real tables, what belongs to a member goes with them
      if (path.endsWith("/members")) for (const { id } of rows) {
        user.members = user.members.filter((m) => m.id !== id);
        for (const list of ["subs", "payments", "training"]) user[list] = user[list].filter((r) => r.member_id !== id);
      }
      if (path.endsWith("/website_enquiries")) user.enquiries = user.enquiries.filter((e) => !rows.includes(e));
      return rows;
    }
    if (req.method === "PATCH") {
      rows.forEach((row) => Object.assign(row, body()));
      return req.headers.prefer?.includes("return=representation") ? rows : null;
    }
    if (req.method === "POST") {
      const plan = body();
      if (user.plans.some((p) => p.plan_name === plan.plan_name)) throw Object.assign(fail("duplicate key", 409), { code: "23505" });
      Object.assign(addPlan(user, plan.plan_name, plan.duration_months, plan.price), plan);
      return null;
    }
    const sort = query.get("order")?.split(".")[0];
    if (sort && sort !== "created_at") rows.sort((a, b) => (a[sort] > b[sort] ? 1 : -1));
    const start = Number(query.get("offset") ?? 0);
    const page = rows.slice(start, start + Number(query.get("limit") ?? 1000));
    return req.headers.accept?.includes("pgrst.object") ? page[0] : page;
  }

  const [, , , action, ...rest] = path.split("/");
  if (path.startsWith("/storage/v1/object/list/")) {
    const { prefix } = body();
    return [...files.keys()].filter((k) => k.startsWith(`${rest[1]}/${prefix}/`)).map((k) => ({ id: k, name: k.split("/").pop() }));
  }
  if (path.startsWith("/storage/v1/object/sign/")) {
    return body().paths.map((p) => ({ path: p, signedURL: files.has(`${rest[1]}/${p}`) ? `/../../fake-file/${encodeURIComponent(`${rest[1]}/${p}`)}` : null, error: null }));
  }
  if (action === "object") {
    if (req.method === "DELETE") return body().prefixes.filter((p) => files.delete(`${rest[0]}/${p}`)).map((name) => ({ name }));
    // supabase-js sends a multipart form. Keep the bytes between the headers and the last boundary.
    const boundary = `--${req.headers["content-type"].split("boundary=")[1]}`;
    const marker = raw.indexOf('name=""');
    const start = raw.indexOf("\r\n\r\n", marker) + 4;
    const type = /content-type: (\S+)/i.exec(raw.subarray(marker, start).toString())?.[1] ?? "image/jpeg";
    files.set(rest.map(decodeURIComponent).join("/"), { type, bytes: raw.subarray(start, raw.lastIndexOf(boundary) - 2) });
    return { Key: rest.join("/"), Id: randomUUID() };
  }
  throw fail(`Not covered by the stand-in: ${req.method} ${path}`, 501);
}

createServer(async (req, res) => {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  if (req.method === "OPTIONS") {
    // "*" doesn't cover the Authorization header, so name what the browser asked for.
    return res.writeHead(204, { ...headers, "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*" }).end();
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    const result = await handle(req, new URL(req.url, "http://localhost"), Buffer.concat(chunks));
    if (result?.bytes) return res.writeHead(200, { ...headers, "content-type": result.type }).end(result.bytes);
    res.writeHead(200, { ...headers, "content-type": "application/json" }).end(JSON.stringify(result));
  } catch (error) {
    if (!error.status) console.error(req.method, req.url, error);
    if (error.body) return res.writeHead(error.status, { ...headers, "content-type": "application/json" }).end(JSON.stringify(error.body));
    const { message, code = "P0001", error_code } = error;
    res.writeHead(error.status ?? 500, { ...headers, "content-type": "application/json" }).end(JSON.stringify({ message, msg: message, code, error_code }));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Stand-in Supabase on http://127.0.0.1:${PORT}`));
