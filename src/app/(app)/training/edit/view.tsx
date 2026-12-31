"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { useData } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { planEnded } from "@/components/plan-ended";
import { Button, ButtonLink, Card, Choice, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { WeekFields } from "@/components/week-fields";
import { saveTraining, saveTrainingWeek } from "@/lib/actions/training";
import { addDays, formatDate, todayInIndia } from "@/lib/format";
import { endOf, isRunning, mondayOf, READY, REST, weekDays, type Day, type TrainingPlan } from "@/lib/training";
import type { MemberRow } from "@/lib/types";

const EMPTY = Array<Day>(7).fill(REST);

export function EditTrainingView() {
  const params = useSearchParams();
  const [id, member, week] = ["id", "member", "week"].map((key) => params.get(key));
  const [status, list, members] = [useData("status"), useData("training"), useData("members")];
  if (!status.data || !list.data || !members.data) return <Waiting on={[status, list, members]} />;

  const today = todayInIndia();
  const plan = list.data.find((p) => p.id === id);
  const message = (title: string, text: string, action = <ButtonLink href="/training">Personal training</ButtonLink>) =>
    <EmptyState heading="h1" title={title} action={action}>{text}</EmptyState>;
  if (status.data.is_expired) return message(planEnded.title, "Renew GymScribe to make or change training plans. Everything you saved is safe.", planEnded.action);
  if (id && (!plan || !isRunning(plan, today))) return message("This training plan can't be changed", "It has ended or was stopped.");

  const number = Number(week);
  if (plan && Number.isInteger(number) && number >= 1 && number <= plan.weeks) return <OneWeek key={number} plan={plan} number={number} />;
  if (plan) return <PlanForm plan={plan} plans={list.data} members={[]} today={today} />;

  const running = new Map(list.data.filter((p) => isRunning(p, today)).map((p) => [p.member_id, p.id]));
  if (member && running.has(member)) {
    return message("This member already has a training plan", "Change that one, or stop it first.", <ButtonLink href={`/training/plan?id=${running.get(member)}`}>Open the plan</ButtonLink>);
  }
  const free = members.data.filter((m) => !running.has(m.member_id));
  if (!free.length) return message("Nobody to make a plan for", "Every member has a training plan, or you have no members yet.");
  return <PlanForm key={member} plans={list.data} members={free} member={free.find((m) => m.member_id === member)?.member_id} today={today} />;
}

function OneWeek({ plan, number }: { plan: TrainingPlan; number: number }) {
  const [week, setWeek] = useState(weekDays(plan, number));
  const back = `/training/plan?id=${plan.id}&week=${number}`;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={`Change week ${number}`} back={{ href: back, label: plan.member.name }} description="Only this week changes. The other weeks stay the same." />
      <Card>
        <ActionForm action={saveTrainingWeek.bind(null, plan.id, number)} submitLabel={`Save week ${number}`} cancel={<ButtonLink href={back} variant="secondary">Cancel</ButtonLink>}>
          {plan.changes[number] && (
            <fieldset className="divide-y divide-line overflow-hidden rounded-control border border-line-strong">
              <legend className="sr-only">What to save</legend>
              <Choice name="fix" value="different" defaultChecked title="Keep this week different" detail="Save what is below." />
              <Choice name="fix" value="same" title="Make it the same as the others" detail="What is below is thrown away." />
            </fieldset>
          )}
          <WeekFields week={week} onChange={setWeek} />
        </ActionForm>
      </Card>
    </div>
  );
}

function PlanForm({ plan, plans, members, member, today }: { plan?: TrainingPlan; plans: TrainingPlan[]; members: MemberRow[]; member?: string; today: string }) {
  const [week, setWeek] = useState(plan?.week ?? EMPTY);
  const [name, setName] = useState(plan?.name ?? "");
  const [start, setStart] = useState(plan?.start_date ?? mondayOf(addDays(today, 6)));
  const [weeks, setWeeks] = useState(String(plan?.weeks ?? 8));
  const [from, setFrom] = useState("");
  const [typed, setTyped] = useState(false);
  const [asking, setAsking] = useState("");

  const sources = new Map<string, { name: string; week: Day[] }>([...READY, ...plans.slice(0, 30)].map((p) => [p.id, p]));
  function fill(id: string) {
    const source = sources.get(id);
    if (!name || name === sources.get(from)?.name) setName(source?.name ?? "");
    setWeek(source?.week ?? EMPTY);
    setFrom(id);
    setTyped(false);
    setAsking("");
  }

  const trainers = [...new Set(plans.flatMap((p) => p.trainer ?? []))];
  const length = Number(weeks);
  const end = start && Number.isInteger(length) && length >= 1 && length <= 52 ? endOf(start, length) : undefined;
  const back = plan ? `/training/plan?id=${plan.id}` : "/training";
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={plan ? "Change training plan" : "New training plan"} back={{ href: back, label: plan ? plan.member.name : "Personal training" }}
        description="Only you see this. Members don't get any message."
      />
      <Card>
        <ActionForm action={saveTraining.bind(null, plan?.id ?? null)} submitLabel={plan ? "Save changes" : "Save plan"} cancel={<ButtonLink href={back} variant="secondary">Cancel</ButtonLink>}>
          {!plan && (
            <>
              <Select label="Member" name="member_id" defaultValue={member ?? ""}>
                <option value="" disabled>Choose a member</option>
                {members.map((m) => <option key={m.member_id} value={m.member_id}>{m.name}, {m.phone}</option>)}
              </Select>
              <Select label="Start from" name="from" optional value={from} onChange={(e) => (typed ? setAsking(e.target.value || "empty") : fill(e.target.value))}>
                <option value="">Empty week</option>
                <optgroup label="Ready plans">
                  {READY.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.note}</option>)}
                </optgroup>
                {plans.length > 0 && (
                  <optgroup label="Same as another member">
                    {plans.slice(0, 30).map((p) => <option key={p.id} value={p.id}>{p.member.name}: {p.name}</option>)}
                  </optgroup>
                )}
              </Select>
              {asking && (
                <div role="alert" className="rounded-control bg-warn-tint px-4 py-3 text-sm text-ink">
                  <p>This replaces the days you filled in.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button small onClick={() => fill(asking === "empty" ? "" : asking)}>Replace</Button>
                    <Button small variant="secondary" onClick={() => setAsking("")}>Keep mine</Button>
                  </div>
                </div>
              )}
            </>
          )}
          <Field label="Plan name" name="name" placeholder="Muscle gain" maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Trainer" name="trainer" optional maxLength={60} autoComplete="off" list="trainers" defaultValue={plan?.trainer ?? ""} />
            <Field label="Time" name="session_time" type="time" optional defaultValue={plan?.session_time?.slice(0, 5) ?? ""} />
            <Field label="Start date" name="start_date" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            <Field label="How many weeks" name="weeks" type="number" inputMode="numeric" min={1} max={52} step={1} value={weeks} onChange={(e) => setWeeks(e.target.value)} />
          </div>
          <datalist id="trainers">{trainers.map((t) => <option key={t} value={t} />)}</datalist>
          {end && <p className="num text-sm text-muted">Ends on Sunday, {formatDate(end)}.</p>}
          <div>
            <h2 className="text-lg">Monday to Sunday</h2>
            <p className="mt-1 mb-4 text-sm text-muted">The same every week. After saving, you can make one week different.</p>
            <WeekFields week={week} onChange={(next) => { setWeek(next); setTyped(true); }} />
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
