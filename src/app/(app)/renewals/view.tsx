"use client";

import { useSearchParams } from "next/navigation";
import { useData } from "@/components/app-data";
import { FilterTabs } from "@/components/filter-tabs";
import { ChatLink } from "@/components/chat-link";
import { Waiting } from "@/components/loading";
import { MemberLink } from "@/components/member-link";
import { RenewButton } from "@/components/renew-button";
import { Badge, daysTone, EmptyState, PageHeader } from "@/components/ui";
import { daysLeftLabel, formatDate, formatMoney, todayInIndia } from "@/lib/format";
import type { ExpiringRow, MemberRow, PendingRow } from "@/lib/types";

type Row = {
  key: string;
  memberId: string;
  name: string;
  phone: string;
  plan: string | null;
  expiry: string | null;
  days: number | null;
  pending: number;
  subscriptionId?: string;
};

const ending = (rows: ExpiringRow[], from: number, to: number): Row[] =>
  rows.filter((r) => r.days_remaining >= from && r.days_remaining <= to).map((r) => ({
    key: r.member_id + r.expiry_date,
    memberId: r.member_id,
    name: r.member_name,
    phone: r.member_phone,
    plan: r.plan_name,
    expiry: r.expiry_date,
    days: r.days_remaining,
    pending: r.pending_amount,
  }));

const owing = (rows: PendingRow[]): Row[] =>
  rows.map((r) => ({
    key: r.subscription_id,
    memberId: r.member_id,
    name: r.member_name,
    phone: r.member_phone,
    plan: r.plan_name,
    expiry: r.expiry_date,
    days: null,
    pending: r.pending_amount,
    subscriptionId: r.subscription_id,
  }));

const overdue = (rows: MemberRow[]): Row[] =>
  rows
    .filter((m) => m.membership_status === "Expired")
    .map((m) => ({
      key: m.member_id,
      memberId: m.member_id,
      name: m.name,
      phone: m.phone,
      plan: m.plan_name,
      expiry: m.expiry_date,
      days: m.days_remaining,
      pending: m.pending_amount,
    }))
    .sort((a, b) => (b.days ?? -Infinity) - (a.days ?? -Infinity));

/** `from` is the list on the phone that a tab is picked out of. */
const views = {
  week: { label: "Next 7 days", empty: "No plans end in the next 7 days.", from: "expiring" },
  today: { label: "Today", empty: "No plans end today.", from: "expiring" },
  tomorrow: { label: "Tomorrow", empty: "No plans end tomorrow.", from: "expiring" },
  soon: { label: "2 to 3 days", empty: "No plans end in 2 to 3 days.", from: "expiring" },
  overdue: { label: "Overdue", empty: "No one is overdue.", from: "members" },
  pending: { label: "Pending payments", empty: "Everyone has paid in full.", from: "pending" },
  "inactive-pending": { label: "Left gym, pending", empty: "No one who left owes anything.", from: "leftPending" },
} as const;
type View = keyof typeof views;

function rowsFor(view: View, data: unknown): Row[] {
  if (view === "overdue") return overdue(data as MemberRow[]);
  if (view === "pending" || view === "inactive-pending") return owing(data as PendingRow[]);
  const [from, to] = { week: [0, 7], today: [0, 0], tomorrow: [1, 1], soon: [2, 3] }[view];
  return ending(data as ExpiringRow[], from, to);
}

export function RenewalsView() {
  const wanted = useSearchParams().get("view") ?? "";
  const view: View = Object.hasOwn(views, wanted) ? (wanted as View) : "week";
  const [gym, summary, list] = [useData("status"), useData("dashboard"), useData(views[view].from)];
  const stats = summary.data;
  const rows = list.data && rowsFor(view, list.data);
  const today = todayInIndia();
  const counts: Record<View, number> | undefined = stats && {
    week: stats.expiring_in_7_days,
    today: stats.expiring_today,
    tomorrow: stats.expiring_in_1_day,
    soon: stats.expiring_in_2_days + stats.expiring_in_3_days,
    overdue: stats.expired_members,
    pending: stats.pending_members,
    "inactive-pending": stats.inactive_pending_members,
  };

  return (
    <>
      <PageHeader title="Renewals" description="Plans that are ending and payments still to collect." />
      <div className="mb-6">
        <FilterTabs
          label="Choose a list"
          tabs={(Object.keys(views) as View[]).map((key) => ({
            label: views[key].label,
            href: key === "week" ? "/renewals" : `/renewals?view=${key}`,
            current: key === view,
            count: counts?.[key],
          }))}
        />
      </div>

      {!rows || !gym.data ? <Waiting on={[gym, list]} size="part" /> : rows.length === 0 ? (
        <EmptyState title={views[view].empty} />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-panel">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center lg:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <MemberLink id={r.memberId} className="font-bold break-words text-ink hover:text-link">{r.name}</MemberLink>
                  {r.days !== null && <Badge tone={daysTone(r.days)}>{daysLeftLabel(r.days)}</Badge>}
                </div>
                <p className="num mt-1 text-sm text-muted">
                  {[r.plan, r.expiry && `${r.expiry < today ? "ended" : "ends"} ${formatDate(r.expiry)}`].filter(Boolean).join(", ")}
                </p>
                {r.pending > 0 && <p className="num mt-1 text-sm font-bold text-warn">{formatMoney(r.pending)} due</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                <ChatLink name={r.name} phone={r.phone} />
                <RenewButton memberId={r.memberId} name={r.name} pending={r.pending} subscriptionId={r.subscriptionId} off={gym.data!.is_expired} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
