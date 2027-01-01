"use client";

import { ChevronRight, Dumbbell, Inbox } from "lucide-react";
import Link from "next/link";
import { useData } from "@/components/app-data";
import { ChatLink } from "@/components/chat-link";
import { Waiting } from "@/components/loading";
import { MemberLink } from "@/components/member-link";
import { RenewButton } from "@/components/renew-button";
import { Badge, ButtonLink, Card, daysTone, PageHeader, textLinkClass } from "@/components/ui";
import { daysLeftLabel, formatMoney, plural, todayInIndia } from "@/lib/format";
import { isRunning, sessionOn } from "@/lib/training";

const SHOWN = 6;

/** Keeps its place while the training plans are still being read, and stays a plain link if they can't be. */
function TrainingToday() {
  const { data: plans } = useData("training");
  const today = todayInIndia();
  const now = plans?.filter((plan) => isRunning(plan, today)).flatMap((plan) => sessionOn(plan, today, today) ?? []);
  const done = now?.filter((session) => session.state === "done").length;
  return (
    <Link href="/training" className="group mt-3 flex min-h-18 items-center gap-4 rounded-card border border-line bg-panel px-5 py-3 transition-colors hover:border-line-strong hover:bg-raised lg:px-7">
      <Dumbbell size={20} aria-hidden="true" className="shrink-0 text-link" />
      <span className="grow">
        <span className="block font-bold text-ink">Personal training</span>
        <span className="num block text-sm text-muted">
          {!now ? "Weekly workouts for each member" : !plans?.length ? "Make a weekly workout for a member" : now.length ? `${plural(now.length, "session")} today, ${done} done` : "No training today"}
        </span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}

/** Only for a gym with a website. On a phone this is the way to them. */
function NewEnquiries() {
  const { data } = useData("enquiries");
  if (!data?.live && !data?.rows.length) return null;
  const fresh = data.rows.filter((row) => row.status === "new");
  return (
    <Link href="/enquiries" className={`group mt-3 flex min-h-18 items-center gap-4 rounded-card border bg-panel px-5 py-3 transition-colors hover:bg-raised lg:px-7 ${fresh.length ? "border-link" : "border-line hover:border-line-strong"}`}>
      <Inbox size={20} aria-hidden="true" className="shrink-0 text-link" />
      <span className="min-w-0 grow">
        <span className="block font-bold text-ink">{fresh.length ? `${plural(fresh.length, "new enquiry", "new enquiries")} from your website` : "Website enquiries"}</span>
        <span className="block truncate text-sm text-muted">{fresh.length ? fresh.slice(0, 3).map((row) => row.name).join(", ") : "No one is waiting for a call"}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}

export function DashboardView() {
  const [status, summary, ending] = [useData("status"), useData("dashboard"), useData("expiring")];
  if (!status.data || !summary.data || !ending.data) return <Waiting on={[status, summary, ending]} />;
  const [gym, stats, expiring] = [status.data, summary.data, ending.data];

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

      <section aria-label="Overview" className="on-dark gym-panel grid gap-3 overflow-hidden rounded-card border border-line p-3 text-white lg:min-h-80 lg:grid-cols-[1fr_2fr] lg:items-end lg:p-4">
        <Link href="/members" className="rounded-[1.125rem] px-4 pt-4 pb-3 transition-colors hover:bg-white/5 lg:p-5">
          <span className="block text-sm text-hero-muted">Members</span>
          <span className="num mt-1 block text-[2.75rem] leading-none font-light tracking-tight lg:text-6xl">{stats.total_members.toLocaleString("en-IN")}</span>
          <span className="mt-2 block text-sm">{stats.running_plan_members.toLocaleString("en-IN")} with a running plan</span>
        </Link>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ["Collected this month", stats.collected_this_month, "All payments", "/insights"],
            ["Pending", stats.total_pending, plural(stats.pending_members, "member"), "/renewals?view=pending"],
            ["Pending, left gym", stats.inactive_pending, plural(stats.inactive_pending_members, "member"), "/renewals?view=inactive-pending"],
          ].map(([label, value, note, href]) => (
            <Link key={label} href={String(href)} className="grid grid-cols-[1fr_auto] items-center gap-x-4 rounded-[1.125rem] border border-white/10 bg-page/85 px-4 py-2.5 transition sm:block sm:p-4 duration-300 ease-glide hover:-translate-y-0.5 hover:bg-hero-raised/90 lg:p-5">
              <span className="block text-sm text-hero-muted">{label}</span>
              <span className="num row-span-2 block text-xl font-normal sm:mt-2 sm:text-2xl">{formatMoney(Number(value))}</span>
              <span className="col-start-1 row-start-2 block text-sm sm:mt-1">{note}</span>
            </Link>
          ))}
        </div>
      </section>

      <NewEnquiries />

      <section aria-label="Plans ending" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {due.map(({ label, value, note, href, tone }) => (
          <Link key={href} href={href} className="rounded-card border border-line bg-panel p-4 transition lg:p-5 duration-300 ease-glide hover:-translate-y-0.5 hover:border-line-strong hover:bg-raised">
            <span className="block text-sm font-bold text-ink">{label}</span>
            <span className={`num mt-2 block text-[2rem] leading-tight font-light tracking-tight lg:text-4xl ${value ? tone : "text-muted"}`}>{value}</span>
            <span className="mt-1 block text-sm text-muted">{note}</span>
          </Link>
        ))}
      </section>

      <TrainingToday />

      <Card
        title="Ending in the next 7 days"
        className="mt-3"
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
              <li key={row.member_id} className="grid gap-x-6 gap-y-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center sm:py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <MemberLink id={row.member_id} className="font-bold break-words text-ink hover:text-link">{row.member_name}</MemberLink>
                    <Badge tone={daysTone(row.days_remaining)}>{daysLeftLabel(row.days_remaining)}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">{row.plan_name}</p>
                  {row.pending_amount > 0 && <p className="num mt-1 text-sm font-bold text-warn">{formatMoney(row.pending_amount)} due</p>}
                </div>
                <div className="flex flex-wrap gap-3">
                  <ChatLink name={row.member_name} phone={row.member_phone} />
                  <RenewButton memberId={row.member_id} name={row.member_name} pending={row.pending_amount} off={gym.is_expired} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
