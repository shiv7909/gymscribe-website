"use client";

import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ActionForm } from "@/components/action-form";
import { useData } from "@/components/app-data";
import { Dialog } from "@/components/dialog";
import { Waiting } from "@/components/loading";
import { planEnded } from "@/components/plan-ended";
import { ShallowLink } from "@/components/shallow-link";
import { TrainingMark } from "@/components/training-mark";
import { Badge, ButtonLink, Card, DataList, EmptyState, PageHeader, textLinkClass } from "@/components/ui";
import { stopTraining } from "@/lib/actions/training";
import { formatDate, plural, todayInIndia } from "@/lib/format";
import { withParams } from "@/lib/params";
import { allSessions, DAYS, dayIndex, formatTime, isRunning, sessions, tally, weekNumber, type Session } from "@/lib/training";

const looks: Record<Session["state"], { word: string; look: string }> = {
  done: { word: "done", look: "bg-good-tint text-good-active" },
  missed: { word: "missed", look: "bg-bad-tint text-bad-active" },
  open: { word: "not marked", look: "bg-warn-tint text-warn" },
  coming: { word: "coming", look: "bg-surface text-ink" },
  rest: { word: "rest", look: "text-muted" },
};

export function TrainingPlanView() {
  const params = useSearchParams();
  const [status, list] = [useData("status"), useData("training")];
  const plan = list.data?.find((p) => p.id === params.get("id"));
  const name = plan?.member.name;
  useEffect(() => {
    if (name) document.title = `Training for ${name} | GymScribe`;
  }, [name]);

  if (!status.data || !list.data) return <Waiting on={[status, list]} />;
  if (!plan) {
    return <EmptyState heading="h1" title="This training plan isn't here" action={<ButtonLink href="/training">Personal training</ButtonLink>}>It may be more than a year old.</EmptyState>;
  }
  const off = status.data.is_expired;
  const today = todayInIndia();
  const running = isRunning(plan, today);
  const current = weekNumber(plan, today);
  const asked = Number(params.get("week"));
  const number = Number.isInteger(asked) && asked >= 1 && asked <= plan.weeks ? asked : current;
  const week = sessions(plan, number, today);
  const wanted = params.get("day");
  const day = wanted !== null && /^[0-6]$/.test(wanted) ? Number(wanted)
    : number === current && running && today >= plan.start_date ? dayIndex(today) : Math.max(0, week.findIndex((s) => s.state !== "rest"));
  const session = week[day];
  const all = tally(allSessions(plan, today));
  const others = list.data.some((p) => p.member_id === plan.member_id && p.id !== plan.id && isRunning(p, today));
  const to = (change: Record<string, string | number>) => withParams("/training/plan", { id: plan.id, ...change });
  const arrow = "flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink hover:border-ink aria-disabled:pointer-events-none aria-disabled:opacity-40";

  return (
    <>
      <PageHeader
        title={plan.member.name} back={{ href: "/training", label: "Personal training" }}
        description={[plan.name, plan.trainer, formatTime(plan.session_time)].filter(Boolean).join(", ")}
      >
        {running ? <ButtonLink off={off} href={`/training/edit?id=${plan.id}`} variant="secondary" small>Change plan</ButtonLink>
          : !others && plan.member.status !== "Inactive" && <ButtonLink off={off} href={`/training/edit?member=${plan.member_id}`} small>New plan</ButtonLink>}
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <section aria-label="Week" className="min-w-0 rounded-card border border-line bg-panel p-4 sm:p-5 lg:p-7">
          <div className="flex items-center justify-between gap-3">
            <ShallowLink replace href={to({ week: number - 1 })} aria-label="Week before" aria-disabled={number === 1 || undefined} tabIndex={number === 1 ? -1 : undefined} className={arrow}><ChevronLeft size={20} aria-hidden="true" /></ShallowLink>
            <div className="text-center">
              <h2 className="text-lg">Week {number} of {plan.weeks}</h2>
              <p className="num text-sm text-muted">{formatDate(week[0].date)} to {formatDate(week[6].date)}</p>
            </div>
            <ShallowLink replace href={to({ week: number + 1 })} aria-label="Week after" aria-disabled={number === plan.weeks || undefined} tabIndex={number === plan.weeks ? -1 : undefined} className={arrow}><ChevronRight size={20} aria-hidden="true" /></ShallowLink>
          </div>

          <ul aria-label="Days" className="mt-5 grid grid-cols-7 gap-1 sm:gap-2">
            {week.map((s, i) => (
              <li key={s.date}>
                <ShallowLink
                  replace href={to({ week: number, day: String(i) })} aria-current={i === day ? "true" : undefined}
                  aria-label={`${DAYS[i]}${s.date === today ? ", today" : ""}: ${s.state === "rest" ? "rest" : `${s.title}, ${looks[s.state].word}`}`}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-control border border-transparent text-xs aria-[current]:border-ink ${looks[s.state].look}`}
                >
                  <span className={s.date === today ? "font-bold underline underline-offset-4" : ""}>{DAYS[i].slice(0, 3)}</span>
                  <span className="num flex h-5 items-center text-sm font-bold">
                    {s.state === "done" ? <Check size={18} aria-hidden="true" /> : s.state === "missed" ? <X size={18} aria-hidden="true" /> : Number(s.date.slice(8))}
                  </span>
                </ShallowLink>
              </li>
            ))}
          </ul>

          <div className="mt-6">
            <h3 className="text-lg font-bold">{DAYS[day]}: {session.title || "rest"}</h3>
            {session.moves.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {session.moves.map((move, i) => (
                  <li key={i} className="flex justify-between gap-6 py-3">
                    <span className="min-w-0 break-words text-ink">{move.name}</span>
                    <span className="num max-w-1/2 shrink-0 text-right break-words text-muted">{move.amount}</span>
                  </li>
                ))}
              </ul>
            )}
            {session.state === "coming" && <p className="mt-4 text-sm text-muted">You can mark this on {formatDate(session.date)}.</p>}
            {["done", "missed", "open"].includes(session.state) && (
              <div className="mt-5"><TrainingMark key={session.date} planId={plan.id} session={session} who={plan.member.name} off={off} /></div>
            )}
          </div>

          {running && !off && (
            <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
              {plan.changes[number] && <Badge>This week is different</Badge>}
              <Link href={`/training/edit?id=${plan.id}&week=${number}`} className={`${textLinkClass} inline-flex min-h-11 items-center`}>Change only week {number}</Link>
            </p>
          )}
        </section>

        <Card title="So far">
          <DataList rows={[
            ["Done", `${all.done} of ${all.total}`],
            ["Missed", all.missed],
            ["Not marked", all.open],
            ["Starts", formatDate(plan.start_date)],
            plan.stopped_at ? ["Stopped", formatDate(plan.stopped_at)] : ["Ends", formatDate(plan.end_date)],
          ]} />
          <div className="mt-4 flex flex-wrap gap-x-5 text-sm">
            <Link href={`/members/${plan.member_id}`} className={`${textLinkClass} inline-flex min-h-11 items-center`}>Open member</Link>
            {running && !off && <ShallowLink href={to({ dialog: "stop" })} className="inline-flex min-h-11 items-center font-bold text-bad-active underline-offset-4 hover:underline">Stop plan</ShallowLink>}
          </div>
        </Card>
      </div>

      {params.get("dialog") === "stop" && running && (
        <Dialog title={off ? planEnded.title : `Stop training for ${plan.member.name}?`} closeHref={to({})}>
          {off ? planEnded.action : (
            <>
              <p className="mb-6">The plan ends now, and you can make a new one. {all.done + all.missed > 0 && `The ${plural(all.done + all.missed, "session")} you marked stay saved.`}</p>
              <ActionForm action={stopTraining.bind(null, plan.id)} submitLabel="Stop plan" pendingLabel="Stopping…" variant="danger" cancelLabel="Keep plan">{null}</ActionForm>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
