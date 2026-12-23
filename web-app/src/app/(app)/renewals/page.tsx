import type { Metadata } from "next";
import Link from "next/link";
import { FilterTabs } from "@/components/filter-tabs";
import { ChatLink } from "@/components/chat-link";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { requireGym } from "@/lib/data/gym";
import { getDashboard, listAllMembers, listExpiring, listPending } from "@/lib/data/members";
import { daysLeftLabel, formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Renewals" };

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

const expiring = (from: number, to: number) => async (): Promise<Row[]> =>
  (await listExpiring(from, to)).map((r) => ({
    key: r.member_id + r.expiry_date,
    memberId: r.member_id,
    name: r.member_name,
    phone: r.member_phone,
    plan: r.plan_name,
    expiry: r.expiry_date,
    days: r.days_remaining,
    pending: r.pending_amount,
  }));

const pending = (inactive: boolean) => async (): Promise<Row[]> =>
  (await listPending({ inactive })).map((r) => ({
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

const overdue = async (): Promise<Row[]> =>
  (await listAllMembers({ status: "Expired" }))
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

const views = {
  week: { label: "Next 7 days", empty: "No plans end in the next 7 days.", load: expiring(0, 7) },
  today: { label: "Today", empty: "No plans end today.", load: expiring(0, 0) },
  tomorrow: { label: "Tomorrow", empty: "No plans end tomorrow.", load: expiring(1, 1) },
  soon: { label: "2 to 3 days", empty: "No plans end in 2 to 3 days.", load: expiring(2, 3) },
  overdue: { label: "Overdue", empty: "No one is overdue.", load: overdue },
  pending: { label: "Pending payments", empty: "Everyone has paid in full.", load: pending(false) },
  "inactive-pending": { label: "Left gym, pending", empty: "No one who left owes anything.", load: pending(true) },
};
type View = keyof typeof views;

export default async function RenewalsPage({ searchParams }: PageProps<"/renewals">) {
  const wanted = String((await searchParams).view ?? "");
  const view: View = Object.hasOwn(views, wanted) ? (wanted as View) : "week";
  const [gym, stats, rows] = await Promise.all([requireGym(), getDashboard(), views[view].load()]);

  const today = new Date().toISOString().slice(0, 10);
  const counts: Record<View, number> = {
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
            count: counts[key],
          }))}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState title={views[view].empty} />
      ) : (
        <ul className="divide-y divide-line border border-line">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center lg:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/members/${r.memberId}`} className="font-bold break-words text-ink hover:text-primary">{r.name}</Link>
                  {r.days !== null && <Badge tone={r.days <= 0 ? "bad" : "warn"}>{daysLeftLabel(r.days)}</Badge>}
                </div>
                <p className="num mt-1 text-sm text-muted">
                  {[r.plan, r.expiry && `${r.expiry < today ? "ended" : "ends"} ${formatDate(r.expiry)}`].filter(Boolean).join(", ")}
                </p>
                {r.pending > 0 && <p className="num mt-1 text-sm font-bold text-warn">{formatMoney(r.pending)} due</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                <ChatLink name={r.name} phone={r.phone} />
                {r.pending > 0 ? (
                  <ButtonLink small off={gym.is_expired} aria-label={`Record payment for ${r.name}`} href={`/members/${r.memberId}?dialog=pay${r.subscriptionId ? `&sub=${r.subscriptionId}` : ""}`}>Record payment</ButtonLink>
                ) : (
                  <ButtonLink small off={gym.is_expired} aria-label={`Renew ${r.name}`} href={`/members/${r.memberId}?dialog=renew`}>Renew</ButtonLink>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
