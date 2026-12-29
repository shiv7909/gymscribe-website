import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireGym } from "@/lib/data/gym";
import { getSupabase } from "@/lib/supabase/server";
import type { DashboardSummary, ExpiringRow, MemberDetails, MemberRow, PendingRow } from "@/lib/types";

export const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type MemberQuery = {
  search?: string;
  status?: string;
  gender?: string;
  limit?: number;
  offset?: number;
};

/** With no status, the database leaves out inactive members. */
export async function listMembers({ search, status, gender, limit = PAGE_SIZE, offset = 0 }: MemberQuery) {
  await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_members_list", {
    p_search: search || undefined,
    p_status: status || undefined,
    p_gender: gender || undefined,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw new Error(error.message);
  const members = data as MemberRow[];
  return { members, total: Number(members[0]?.total_count ?? 0) };
}

/** Every matching member. The database returns at most 200 at a time. */
export async function listAllMembers(query: Omit<MemberQuery, "limit" | "offset"> = {}) {
  const size = 200;
  const first = await listMembers({ ...query, limit: size });
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(first.total / size) - 1) }, (_, i) =>
      listMembers({ ...query, limit: size, offset: (i + 1) * size }),
    ),
  );
  return [first, ...rest].flatMap((page) => page.members);
}

export const getMember = cache(async (id: string): Promise<MemberDetails> => {
  if (!UUID.test(id)) notFound();
  await requireGym();
  const supabase = await getSupabase();
  const [{ data, error }, extra] = await Promise.all([
    supabase.rpc("get_member_details", { p_member_id: id }),
    // get_member_details is shared with the mobile app and doesn't return these.
    supabase.from("member_subscriptions").select("id, kind, concession_amount, concession_date, gym_plan_id").eq("member_id", id),
  ]);
  if (error?.message.includes("MEMBER_NOT_FOUND")) notFound();
  if (error || extra.error) throw new Error((error ?? extra.error)!.message);
  const details = data as unknown as MemberDetails;
  const byId = new Map(extra.data.map((row) => [row.id, row]));
  return {
    ...details,
    subscriptions: details.subscriptions.map((s) => ({
      ...s, ...(byId.get(s.id) ?? { kind: "plan", concession_amount: 0, concession_date: null, gym_plan_id: null }),
    })),
  };
});

export async function getDashboard(): Promise<DashboardSummary> {
  await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_dashboard_summary");
  if (error) throw new Error(error.message);
  return data[0];
}

export async function listExpiring(fromDays: number, toDays: number): Promise<ExpiringRow[]> {
  await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_members_expiring_between", {
    p_from_days: fromDays,
    p_to_days: toDays,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function listPending({ inactive = false } = {}): Promise<PendingRow[]> {
  await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc(
    inactive ? "get_inactive_members_with_pending" : "get_members_with_pending_payments",
  );
  if (error) throw new Error(error.message);
  return data;
}
