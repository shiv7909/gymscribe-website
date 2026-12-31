"use client";

import Link from "next/link";
import { useData } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { TrainingMark } from "@/components/training-mark";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { addDays, formatDate, plural, todayInIndia } from "@/lib/format";
import { DAYS, dayIndex, formatTime, isRunning, sessionOn, sessions, tally, weekNumber, type TrainingPlan } from "@/lib/training";

const planLink = (plan: TrainingPlan) => `/training/plan?id=${plan.id}`;
const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function TrainingView() {
  const [status, list] = [useData("status"), useData("training")];
  if (!status.data || !list.data) return <><PageHeader title="Personal training" /><Waiting on={[status, list]} /></>;
  const off = status.data.is_expired;
  const plans = list.data;
  const today = todayInIndia();

  const running = plans.filter((plan) => isRunning(plan, today)).toSorted((a, b) => a.member.name.localeCompare(b.member.name));
  const now = running
    .flatMap((plan) => { const session = sessionOn(plan, today, today); return session ? [{ plan, session }] : []; })
    .toSorted((a, b) => (a.plan.session_time ?? "99").localeCompare(b.plan.session_time ?? "99"));
  // Plans that ended by themselves in the last 30 days, for members who have no new one yet.
  const busy = new Set(running.map((plan) => plan.member_id));
  const over = plans.filter((plan) => {
    if (plan.stopped_at || plan.end_date >= today || plan.end_date < addDays(today, -30) || plan.member.status === "Inactive" || busy.has(plan.member_id)) return false;
    busy.add(plan.member_id);
    return true;
  });

  return (
    <>
      <PageHeader title="Personal training" description="Only you see this. Members don't get any message.">
        <ButtonLink off={off} href="/training/edit">New training plan</ButtonLink>
      </PageHeader>

      {running.length + over.length === 0 ? (
        <EmptyState title="No training plans yet" action={<ButtonLink off={off} href="/training/edit">New training plan</ButtonLink>}>
          Write what a member does from Monday to Sunday, and for how many weeks. Then mark each session Done or Missed.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title="Today" action={<span className="text-sm text-muted">{DAYS[dayIndex(today)]}, {formatDate(today)}</span>}>
            {now.length === 0 ? <p className="text-muted">No training today.</p> : (
              <ul className="divide-y divide-line border-t border-line">
                {now.map(({ plan, session }) => (
                  <li key={plan.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 last:pb-0">
                    <div className="min-w-0">
                      <Link href={planLink(plan)} className="font-bold break-words text-ink hover:text-link">{plan.member.name}</Link>
                      <p className="mt-1 text-sm text-muted">{[session.title, formatTime(plan.session_time), plan.trainer].filter(Boolean).join(", ")}</p>
                    </div>
                    <TrainingMark planId={plan.id} session={session} who={plan.member.name} off={off} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="space-y-4">
            <Card title="Members in training">
              {running.length === 0 ? <p className="text-muted">Nobody has a running plan.</p> : (
                <ul className="divide-y divide-line border-t border-line">
                  {running.map((plan) => {
                    const number = weekNumber(plan, today);
                    const { done, missed, total } = tally(sessions(plan, number, today));
                    const left = daysTo(today, plan.end_date);
                    return (
                      <li key={plan.id} className="last:-mb-3">
                        <Link href={planLink(plan)} className="group flex items-center justify-between gap-4 py-3">
                          <span className="min-w-0">
                            <span className="block font-bold break-words text-ink group-hover:text-link">{plan.member.name}</span>
                            <span className="block text-sm text-muted">{plan.name}, week {number} of {plan.weeks}</span>
                          </span>
                          <span className="shrink-0 text-right text-sm text-muted">
                            {plan.start_date > today ? <Badge>Starts {formatDate(plan.start_date)}</Badge>
                              : left <= 7 ? <Badge tone="warn">{left ? `Ends in ${plural(left, "day")}` : "Ends today"}</Badge>
                              : <span className="num text-ink">{done} of {total} done</span>}
                            {missed > 0 && <span className="num mt-1 block text-bad-active">{missed} missed</span>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {over.length > 0 && (
              <Card title="Finished in the last 30 days">
                <ul className="divide-y divide-line border-t border-line">
                  {over.map((plan) => (
                    <li key={plan.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
                      <div className="min-w-0">
                        <Link href={planLink(plan)} className="font-bold break-words text-ink hover:text-link">{plan.member.name}</Link>
                        <p className="text-sm text-muted">{plan.name}, ended {formatDate(plan.end_date)}</p>
                      </div>
                      <ButtonLink off={off} href={`/training/edit?member=${plan.member_id}`} variant="secondary" small aria-label={`New plan for ${plan.member.name}`}>New plan</ButtonLink>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}
