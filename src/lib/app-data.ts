import { countBy, lastMonths, sumByMonth } from "@/lib/insights";
import { addDays, todayInIndia } from "@/lib/format";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TrainingPlan } from "@/lib/training";
import type { DashboardSummary, Enquiry, ExpiringRow, GymProfile, GymStatus, MemberDetails, MemberRow, PendingRow, Plan } from "@/lib/types";

/**
 * What the signed-in pages show, read by the browser straight from the database. The website's server is
 * far from both the gym and the database, so going through it made every tap slow. Row-level security
 * limits each owner to their own gym, the same as on the server.
 */
async function database() {
  const supabase = getBrowserSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session) return supabase;
  const { pathname, search } = window.location;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load, so nothing of the old session stays
  window.location.assign(`/login?next=${encodeURIComponent(pathname + search)}`);
  return new Promise<never>(() => {}); // the page is on its way out, so there is nothing to show
}

function answer<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

/** The database returns at most 200 at a time. With no status, it leaves out people who left. */
async function members(status?: "Inactive") {
  const supabase = await database();
  const size = 200;
  const read = async (offset: number) =>
    answer(await supabase.rpc("get_members_list", { p_status: status, p_limit: size, p_offset: offset })) as MemberRow[];
  const first = await read(0);
  const more = Math.ceil(Number(first[0]?.total_count ?? 0) / size) - 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, more) }, (_, i) => read((i + 1) * size)));
  return [first, ...rest].flat();
}

/** Money collected in each of the last 6 months. One request returns at most 1000 rows. */
async function revenue() {
  const supabase = await database();
  const rows = 1000;
  // The database counts days in India, so the month has to change at midnight there too.
  const months = lastMonths(6, new Date(Date.now() + 5.5 * 3_600_000));
  const payments: { amount_paid: number; payment_date: string }[] = [];
  for (let start = 0; ; start += rows) {
    const page = answer(
      await supabase.from("member_payments").select("id, amount_paid, payment_date")
        .gte("payment_date", `${months[0]}-01`).order("id").range(start, start + rows - 1),
    );
    payments.push(...page);
    if (page.length < rows) return sumByMonth(payments, months);
  }
}

/** Personal training plans that ran at any time in the last year, newest first, with what was marked. */
async function training() {
  const supabase = await database();
  const rows = 500;
  const plans: TrainingPlan[] = [];
  for (let start = 0; ; start += rows) {
    const page = answer(
      await supabase.from("training_plans")
        .select("id, member_id, name, trainer, session_time, start_date, weeks, end_date, week, changes, stopped_at, members(name, status), training_marks(day, done)")
        .gte("end_date", addDays(todayInIndia(), -365)).order("created_at", { ascending: false }).order("id").range(start, start + rows - 1),
    );
    plans.push(...page.map(({ members, training_marks, ...plan }) => ({
      ...plan, member: members, marks: Object.fromEntries(training_marks.map(({ day, done }) => [day, done])),
    }) as unknown as TrainingPlan));
    if (page.length < rows) return plans;
  }
}

/** What visitors sent from the gym's website, newest first. `live`: the gym has bought a website, so they can come. */
async function enquiries() {
  const supabase = await database();
  const [site, rows] = await Promise.all([
    supabase.from("gym_websites").select("paid_at").maybeSingle(),
    supabase.from("website_enquiries").select("id, name, phone, topic, plan, message, status, created_at").order("created_at", { ascending: false }).limit(500),
  ]);
  if (site.error) throw new Error(site.error.message);
  return { live: !!site.data?.paid_at, rows: answer(rows) as Enquiry[] };
}

export const loaders = {
  status: async (): Promise<GymStatus> => answer(await (await database()).rpc("get_my_gym_status"))[0],
  profile: async (): Promise<GymProfile> => answer(await (await database()).from("gym_profiles").select("*").single()),
  dashboard: async (): Promise<DashboardSummary> => answer(await (await database()).rpc("get_dashboard_summary"))[0],
  members: () => members(),
  left: () => members("Inactive"),
  /** Plans that end from today to 7 days from now. */
  expiring: async (): Promise<ExpiringRow[]> =>
    answer(await (await database()).rpc("get_members_expiring_between", { p_from_days: 0, p_to_days: 7 })),
  pending: async (): Promise<PendingRow[]> => answer(await (await database()).rpc("get_members_with_pending_payments")),
  leftPending: async (): Promise<PendingRow[]> => answer(await (await database()).rpc("get_inactive_members_with_pending")),
  plans: async (): Promise<Plan[]> => answer(await (await database()).from("gym_membership_plans").select("*").order("price")),
  revenue,
  training,
  enquiries,
};
export type DataKey = keyof typeof loaders;
export type DataFor<K extends DataKey> = Awaited<ReturnType<(typeof loaders)[K]>>;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** One member with their plans and payments, or null when there is no such member. */
export async function loadMember(id: string): Promise<MemberDetails | null> {
  if (!UUID.test(id)) return null;
  const supabase = await database();
  const [found, extra] = await Promise.all([
    supabase.rpc("get_member_details", { p_member_id: id }),
    // get_member_details is shared with the mobile app and doesn't return these.
    supabase.from("member_subscriptions").select("id, kind, concession_amount, concession_date, gym_plan_id").eq("member_id", id),
  ]);
  if (found.error?.message.includes("MEMBER_NOT_FOUND")) return null;
  const details = answer(found) as unknown as MemberDetails;
  const byId = new Map(answer(extra).map((row) => [row.id, row]));
  return {
    ...details,
    subscriptions: details.subscriptions.map((s) => ({
      ...s, ...(byId.get(s.id) ?? { kind: "plan", concession_amount: 0, concession_date: null, gym_plan_id: null }),
    })),
  };
}

export const planCounts = (rows: MemberRow[]) => countBy(rows, (m) => m.plan_name ?? "No plan");
export const genderCounts = (rows: MemberRow[]) => countBy(rows, (m) => m.gender ?? "Not set");
