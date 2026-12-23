import "server-only";
import { getDashboard, listAllMembers } from "@/lib/data/members";
import { requireGym } from "@/lib/data/gym";
import { countBy, lastMonths, sumByMonth } from "@/lib/insights";
import { getSupabase } from "@/lib/supabase/server";

const ROWS = 1000;

/** All payments since a date. Read in batches, because one request returns at most 1000 rows. */
async function paymentsSince(from: string) {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const rows: { amount_paid: number; payment_date: string }[] = [];
  for (let start = 0; ; start += ROWS) {
    const { data, error } = await supabase
      .from("member_payments")
      .select("id, amount_paid, payment_date")
      .eq("gym_profile_id", gym_id)
      .gte("payment_date", from)
      .order("id")
      .range(start, start + ROWS - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < ROWS) return rows;
  }
}

export async function getInsights() {
  // The database counts days in India, so the month has to change at midnight there too.
  const months = lastMonths(6, new Date(Date.now() + 5.5 * 3_600_000));
  const [summary, members, payments] = await Promise.all([
    getDashboard(),
    listAllMembers(),
    paymentsSince(`${months[0]}-01`),
  ]);
  return {
    summary,
    revenue: sumByMonth(payments, months),
    plans: countBy(members, (m) => m.plan_name ?? "No plan"),
    genders: countBy(members, (m) => m.gender ?? "Not set"),
  };
}
