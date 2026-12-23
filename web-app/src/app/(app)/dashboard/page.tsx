import type { Metadata } from "next";
import Link from "next/link";
import { ChatLink } from "@/components/chat-link";
import { Badge, ButtonLink, Card, PageHeader, textLinkClass } from "@/components/ui";
import { requireGym } from "@/lib/data/gym";
import { getDashboard, listExpiring } from "@/lib/data/members";
import { daysLeftLabel, formatMoney, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Home" };

const SHOWN = 6;

export default async function DashboardPage() {
  const [gym, stats, expiring] = await Promise.all([requireGym(), getDashboard(), listExpiring(0, 7)]);

  const due: { label: string; value: string | number; note: string; href: string; tone?: string }[] = [
    { label: "End today", value: stats.expiring_today, note: "Renew at the desk", href: "/renewals?view=today", tone: "text-bad-active" },
    { label: "End tomorrow", value: stats.expiring_in_1_day, note: "Last full day", href: "/renewals?view=tomorrow", tone: "text-warn" },
    { label: "End in 2 to 3 days", value: stats.expiring_in_2_days + stats.expiring_in_3_days, note: "Coming up", href: "/renewals?view=soon", tone: "text-warn" },
    { label: "Overdue", value: stats.expired_members, note: "Plan has ended", href: "/renewals?view=overdue", tone: "text-bad-active" },
  ];

  return (
    <>
      <PageHeader title={gym.gym_name}>
        <ButtonLink href="/members/new" off={gym.is_expired} className="max-md:hidden">Add member</ButtonLink>
      </PageHeader>

      <section aria-label="Overview" className="on-dark grid bg-hero text-white lg:grid-cols-[1.2fr_2fr]">
        <Link href="/members" className="p-6 hover:bg-hero-raised lg:p-8">
          <span className="block text-sm text-hero-muted">Members</span>
          <span className="num mt-1 block text-5xl font-bold">{stats.total_members.toLocaleString("en-IN")}</span>
          <span className="mt-2 block text-sm">{stats.running_plan_members.toLocaleString("en-IN")} with a running plan</span>
        </Link>
        <div className="grid border-t border-white/15 sm:grid-cols-3 lg:border-t-0 lg:border-l">
          {[
            ["Collected this month", stats.collected_this_month, "All payments", "/insights"],
            ["Pending", stats.total_pending, plural(stats.pending_members, "member"), "/renewals?view=pending"],
            ["Pending, left gym", stats.inactive_pending, plural(stats.inactive_pending_members, "member"), "/renewals?view=inactive-pending"],
          ].map(([label, value, note, href]) => (
            <Link key={label} href={String(href)} className="border-white/15 px-6 py-4 not-first:border-t sm:py-6 hover:bg-hero-raised sm:not-first:border-t-0 sm:not-first:border-l lg:py-8">
              <span className="block text-sm text-hero-muted">{label}</span>
              <span className="num mt-2 block text-2xl font-bold">{formatMoney(Number(value))}</span>
              <span className="mt-1 block text-sm">{note}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Plans ending" className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {due.map(({ label, value, note, href, tone }) => (
          <Link key={href} href={href} className="border border-line p-5 hover:border-ink">
            <span className="block text-sm font-bold text-ink">{label}</span>
            <span className={`num mt-3 block text-4xl font-bold ${value ? tone : "text-muted"}`}>{value}</span>
            <span className="mt-1 block text-sm text-muted">{note}</span>
          </Link>
        ))}
      </section>

      <Card
        title="Ending in the next 7 days"
        className="mt-4"
        action={expiring.length > SHOWN && (
          <Link href="/renewals" className={`${textLinkClass} inline-flex min-h-11 items-center text-sm`}>
            See all {expiring.length}
          </Link>
        )}
      >
        {expiring.length === 0 ? (
          <p className="text-muted">No plans end this week.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {expiring.slice(0, SHOWN).map((row) => (
              <li key={row.member_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 grow">
                  <Link href={`/members/${row.member_id}`} className="font-bold break-words text-ink hover:text-primary">{row.member_name}</Link>
                  <p className="text-sm text-muted">{row.plan_name}</p>
                </div>
                <Badge tone={row.days_remaining === 0 ? "bad" : "warn"}>{daysLeftLabel(row.days_remaining)}</Badge>
                <ChatLink name={row.member_name} phone={row.member_phone} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
