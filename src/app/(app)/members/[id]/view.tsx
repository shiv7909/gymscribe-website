"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ActionForm } from "@/components/action-form";
import { useData, useMember, usePhotos } from "@/components/app-data";
import { CorrectMembershipFields, CorrectPaymentFields } from "@/components/correct-fields";
import { Dialog } from "@/components/dialog";
import { LeftFields } from "@/components/left-fields";
import { Waiting } from "@/components/loading";
import { PlanFields } from "@/components/plan-fields";
import { planEnded } from "@/components/plan-ended";
import { ShallowLink } from "@/components/shallow-link";
import { ChatLink } from "@/components/chat-link";
import { Avatar, Badge, ButtonLink, Card, DataList, EmptyState, Field, PageHeader, statusTone, textLinkClass } from "@/components/ui";
import { correctMembership, correctPayment, deleteMember, markLeft, recordPayment, rejoinMember, renewMember } from "@/lib/actions/members";
import { addDays, daysLeftLabel, formatDate, formatMoney, statusLabel, todayInIndia } from "@/lib/format";
import { isRunning, weekNumber } from "@/lib/training";
import type { MemberDetails, MemberSubscription } from "@/lib/types";

export function MemberView() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const [dialog, sub, payment] = ["dialog", "sub", "payment"].map((key) => params.get(key) ?? undefined);
  const [status, found] = [useData("status"), useMember(id)];
  const photos = usePhotos([found.data?.member.profile_url]);
  const name = found.data?.member.name;
  useEffect(() => {
    if (name) document.title = `${name} | GymScribe`;
  }, [name]);

  if (found.data === null) notFound();
  if (!status.data || !found.data) return <Waiting on={[status, found]} />;
  const [gym, details] = [status.data, found.data];
  const { member, summary, subscriptions, payments, actions } = details;
  const photo = photos.get(member.profile_url ?? "");
  const planNames = new Map(subscriptions.map((s) => [s.id, s.plan_name]));
  const days = actions.days_remaining ?? (actions.overdue_days === null ? null : -actions.overdue_days);
  const path = `/members/${id}`;
  const off = gym.is_expired;
  const { canRejoin } = whatIsOwed(details);

  return (
    <>
      <PageHeader title={member.name} back={{ href: "/members", label: "Members" }}>
        <ButtonLink off={off} href={`${path}/edit`} variant="secondary"><Pencil size={18} aria-hidden="true" />Edit profile</ButtonLink>
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-4 lg:sticky lg:top-8">
          <section aria-label="Membership" className="on-dark rounded-card border border-line bg-linear-to-br from-primary-tint to-panel p-6 text-white lg:p-7">
            <div className="flex items-center gap-4">
              {photo ? (
                <ShallowLink href={`${path}?dialog=photo`} aria-label="View full photo" className="shrink-0 rounded-[50%] hover:opacity-80">
                  <Avatar name={member.name} src={photo} size={64} />
                </ShallowLink>
              ) : (
                <Avatar name={member.name} size={64} />
              )}
              <div className="min-w-0">
                <Badge tone={statusTone(member.status)}>{statusLabel(member.status)}</Badge>
                <a href={`tel:+91${member.phone}`} className="num mt-1 flex min-h-11 items-center font-bold hover:underline">{member.phone}</a>
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold">
              {member.status === "Inactive" ? "No running plan" : daysLeftLabel(days)}
            </p>
            {actions.has_pending && <p className="num mt-1 text-hero-muted">{formatMoney(actions.pending_amount)} still to collect</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {actions.has_pending && <ButtonLink shallow off={off} href={`${path}?dialog=pay`} small>Record payment</ButtonLink>}
              {(actions.can_renew || actions.can_activate || canRejoin) && (
                <ButtonLink shallow off={off} href={`${path}?dialog=renew`} small variant={actions.primary_action === "NONE" ? "onDark" : "primary"}>
                  {canRejoin ? "Rejoin" : actions.can_activate ? "Make active" : "Renew"}
                </ButtonLink>
              )}
              <ChatLink variant="onDark" name={member.name} phone={member.phone} />
            </div>
          </section>

          <Card title="Details" action={!off && <Link href={`${path}/edit`} aria-label="Change details" className={`${textLinkClass} inline-flex min-h-11 items-center text-sm`}>Edit</Link>}>
            <DataList
              rows={[
                ["Gender", member.gender ?? "Not set"],
                ["Date of birth", formatDate(member.dob)],
                ["Address", member.address || "Not set"],
                ["Notes", member.notes || "None"],
                ["Member since", formatDate(member.created_at)],
              ]}
            />
          </Card>

          <TrainingCard memberId={id} left={member.status === "Inactive"} off={off} />

          {actions.can_make_inactive && (
            <ButtonLink shallow off={off} href={`${path}?dialog=inactive`} variant="secondary" className="w-full">Mark as left</ButtonLink>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <dl className="grid grid-cols-3 overflow-hidden rounded-card border border-line bg-panel">
            {[["Billed", summary.total_billed], ["Paid", summary.total_paid], ["Due", summary.total_due]].map(([label, value]) => (
              <div key={label} className="border-line p-4 not-first:border-l xl:p-6">
                <dt className="text-sm font-normal text-muted">{label}</dt>
                <dd className="num mt-1 text-base font-bold break-words text-ink sm:text-xl">{formatMoney(Number(value))}</dd>
              </div>
            ))}
          </dl>

          <Card title="Memberships">
            {subscriptions.length === 0 && <p className="text-muted">No memberships yet.</p>}
            <ul className="divide-y divide-line">
              {subscriptions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-bold text-ink">{s.plan_name}</p>
                    <p className="num text-sm text-muted">{formatDate(s.start_date)} to {formatDate(s.expiry_date)}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    {canCorrect(s) && !off && (
                      <ShallowLink href={`${path}?dialog=correct-plan`} aria-label={`Correct ${s.plan_name}`} className={`${textLinkClass} inline-flex min-h-11 items-center text-sm`}>Correct</ShallowLink>
                    )}
                    <div className="num text-right text-sm">
                      <p className="font-bold text-ink">{formatMoney(s.final_amount)}</p>
                      {Number(s.discount_amount) > 0 && <p className="text-muted">{formatMoney(s.discount_amount)} off</p>}
                      {s.concession_amount > 0 && (
                        <p className="text-muted">{formatMoney(s.concession_amount)} concession, {formatDate(s.concession_date)}</p>
                      )}
                    </div>
                    {s.pending_amount > 0 ? (
                      <ButtonLink shallow off={off} href={`${path}?dialog=pay&sub=${s.id}`} variant="secondary" small>
                        Pay {formatMoney(s.pending_amount)}
                      </ButtonLink>
                    ) : (
                      <Badge tone="good">{Number(s.final_amount) === 0 && s.kind === "extra_days" ? "Settled" : "Paid"}</Badge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Payments">
            {payments.length === 0 && <p className="text-muted">No payments yet.</p>}
            <ul className="divide-y divide-line">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="num font-bold text-ink">{formatMoney(p.amount_paid)}</p>
                    <p className="num text-sm text-muted">{formatDate(p.payment_date)}, {planNames.get(p.subscription_id) ?? "Membership"}</p>
                  </div>
                  <div className="flex gap-5">
                    {!off && (
                      <ShallowLink href={`${path}?dialog=correct-payment&payment=${p.id}`} aria-label={`Correct payment of ${formatMoney(p.amount_paid)}`} className={`${textLinkClass} inline-flex min-h-11 items-center text-sm`}>Correct</ShallowLink>
                    )}
                    <Link href={`${path}/receipts/${p.id}`} className={`${textLinkClass} inline-flex min-h-11 items-center text-sm`}>Receipt</Link>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {/* Last on the page, away from the buttons used every day. */}
      <ShallowLink href={`${path}?dialog=delete`} className="mt-8 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-bad px-6 font-bold text-bad-active hover:bg-bad hover:text-white sm:w-fit">
        <Trash2 size={18} aria-hidden="true" />Delete member
      </ShallowLink>

      {dialog === "photo" && photo && (
        <Dialog title={member.name} closeHref={path}>
          {/* Signed links change every hour, so the image optimizer would never reuse one. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt={`Photo of ${member.name}`} className="mx-auto max-h-[70dvh] max-w-full object-contain" />
        </Dialog>
      )}
      {off && ["pay", "renew", "inactive", "correct-plan", "correct-payment"].includes(String(dialog)) && (
        <Dialog title={planEnded.title} closeHref={path}>
          <p className="mb-6">{planEnded.text}</p>
          {planEnded.action}
        </Dialog>
      )}
      {dialog === "delete" && <DeleteDialog details={details} path={path} />}
      {!off && dialog === "pay" && <PayDialog details={details} subId={sub} path={path} />}
      {!off && dialog === "renew" && <RenewDialog details={details} path={path} />}
      {!off && dialog === "inactive" && actions.can_make_inactive && <LeftDialog details={details} path={path} />}
      {!off && dialog === "correct-plan" && <CorrectPlanDialog details={details} path={path} />}
      {!off && dialog === "correct-payment" && <CorrectPaymentDialog details={details} paymentId={String(payment)} path={path} />}
    </>
  );
}

/** The member's training plan. Shown once it has been read, so it never holds up the page. */
function TrainingCard({ memberId, left, off }: { memberId: string; left: boolean; off: boolean }) {
  const plans = useData("training").data?.filter((p) => p.member_id === memberId);
  if (!plans || (left && !plans.length)) return null;
  const today = todayInIndia();
  const plan = plans.find((p) => isRunning(p, today));
  const last = plans[0];
  return (
    <Card title="Personal training">
      {plan ? (
        <p>{plan.name}, week {weekNumber(plan, today)} of {plan.weeks}</p>
      ) : (
        <p className="text-muted">{last ? `Last plan: ${last.name}` : "No plan yet."}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {last && <ButtonLink href={`/training/plan?id=${(plan ?? last).id}`} variant="secondary" small>See plan</ButtonLink>}
        {!plan && !left && <ButtonLink off={off} href={`/training/edit?member=${memberId}`} variant="secondary" small>New training plan</ButtonLink>}
      </div>
    </Card>
  );
}

/** Only plans still on sale can be chosen. */
function useActivePlans() {
  const list = useData("plans");
  return { ...list, data: list.data?.filter((plan) => plan.is_active) };
}

/** A concession is only for extra days, so a normal pending payment has to be collected before rejoining. */
function whatIsOwed({ member, subscriptions }: MemberDetails) {
  const unpaid = subscriptions.filter((s) => s.pending_amount > 0);
  const extraDays = unpaid.filter((s) => s.kind === "extra_days");
  const planDue = unpaid.filter((s) => s.kind !== "extra_days").reduce((sum, s) => sum + s.pending_amount, 0);
  return { extraDays, planDue, canRejoin: member.status === "Inactive" && extraDays.length > 0 && planDue === 0 };
}

/** Only the current plan. Older ones are closed, and extra days are settled when the member rejoins. */
const canCorrect = (s: MemberSubscription) => !!s.is_active && s.kind === "plan";

function CorrectPlanDialog({ details: { member, subscriptions }, path }: { details: MemberDetails; path: string }) {
  const list = useActivePlans();
  const current = subscriptions.find(canCorrect);
  if (!current) return null;
  const plans = list.data;
  const others = subscriptions.filter((s) => s.id !== current.id).toSorted((a, b) => b.expiry_date.localeCompare(a.expiry_date));
  const before = others.find((s) => s.kind === "plan");
  return (
    <Dialog title="Correct this membership" closeHref={path}>
      <ActionForm action={correctMembership.bind(null, member.id, current.id)} submitLabel="Save correction">
        {plans ? <CorrectMembershipFields
          plans={plans}
          current={{
            planId: current.gym_plan_id, name: current.plan_name, price: Number(current.total_amount), discount: Number(current.discount_amount),
            start: current.start_date, end: current.expiry_date, paid: Number(current.amount_paid),
          }}
          previous={before && { name: before.plan_name, end: before.expiry_date, paidUntil: others[0].expiry_date }}
        /> : <Waiting on={[list]} size="part" />}
        <p className="text-sm text-muted">{member.name} doesn&apos;t get a WhatsApp message about this.</p>
      </ActionForm>
    </Dialog>
  );
}

function CorrectPaymentDialog({ details: { member, payments, subscriptions }, paymentId, path }: { details: MemberDetails; paymentId: string; path: string }) {
  const payment = payments.find((p) => p.id === paymentId);
  const subscription = subscriptions.find((s) => s.id === payment?.subscription_id);
  if (!payment || !subscription) return null;
  return (
    <Dialog title="Correct this payment" closeHref={path}>
      <ActionForm action={correctPayment.bind(null, member.id, payment.id)} submitLabel="Save correction">
        <CorrectPaymentFields amount={Number(payment.amount_paid)} date={payment.payment_date} max={Number(payment.amount_paid) + Math.max(0, Number(subscription.pending_amount))} />
        <p className="text-sm text-muted">
          {member.name} already got a WhatsApp receipt for the old amount. Tell them, or send the corrected receipt from its page.
        </p>
      </ActionForm>
    </Dialog>
  );
}

function LeftDialog({ details: { member, actions, subscriptions }, path }: { details: MemberDetails; path: string }) {
  const last = subscriptions.toSorted((a, b) => b.expiry_date.localeCompare(a.expiry_date))[0];
  return (
    <Dialog title={`Mark ${member.name} as left?`} closeHref={path}>
      <p className="mb-6">They move from All members to Left gym. If they come back, make them active again by choosing a plan.</p>
      <ActionForm
        action={markLeft.bind(null, member.id)} submitLabel="Mark as left" variant="danger"
      >
        {last && actions.overdue_days ? (
          <LeftFields
            plan={{ price: Number(last.total_amount), start: last.start_date, end: last.expiry_date }}
            today={addDays(last.expiry_date, actions.overdue_days)}
          />
        ) : null}
      </ActionForm>
    </Dialog>
  );
}

/** Works after the gym's own plan has ended too: a member can ask for their data to be removed on any day. */
function DeleteDialog({ details: { member, summary, actions }, path }: { details: MemberDetails; path: string }) {
  const paid = Number(summary.total_paid);
  return (
    <Dialog title={`Delete ${member.name}?`} closeHref={path}>
      <p>This removes everything about them, here and in the phone app:</p>
      <ul className="my-4 list-disc space-y-1 pl-5">
        <li>name, phone number, photo and notes</li>
        <li>all memberships, payments and receipts</li>
        <li>training plans and WhatsApp message history</li>
      </ul>
      {paid > 0 && <p className="mb-4 rounded-control bg-warn-tint px-4 py-3 text-ink">The {formatMoney(paid)} they paid also goes out of your reports.</p>}
      {actions.can_make_inactive && <p className="mb-4">Did they only stop coming? Use <ShallowLink replace href={`${path}?dialog=inactive`} className={textLinkClass}>Mark as left</ShallowLink>. It keeps their payments.</p>}
      <p className="mb-6 font-bold text-ink">This can&apos;t be undone.</p>
      <ActionForm action={deleteMember.bind(null, member.id)} submitLabel="Delete forever" pendingLabel="Deleting…" variant="danger" cancelLabel="Keep member">{null}</ActionForm>
    </Dialog>
  );
}

function PayDialog({ details, subId, path }: { details: MemberDetails; subId?: string; path: string }) {
  const pending = details.actions.pending_subscriptions;
  const chosen = pending.length === 1 ? pending[0] : pending.find((s) => s.subscription_id === subId);

  if (pending.length === 0) {
    return <Dialog title="Record payment" closeHref={path}><p>Nothing is due. Everything has been paid.</p></Dialog>;
  }
  if (!chosen) {
    return (
      <Dialog title="Which membership is this for?" closeHref={path}>
        <ul className="divide-y divide-line border-y border-line">
          {pending.map((s) => (
            <li key={s.subscription_id}>
              <ShallowLink href={`${path}?dialog=pay&sub=${s.subscription_id}`} replace className="flex min-h-16 items-center justify-between gap-4 py-3 hover:bg-surface">
                <span><span className="block font-bold text-ink">{s.plan_name}</span><span className="num text-sm text-muted">Ends {formatDate(s.expiry_date)}</span></span>
                <span className="num font-bold text-warn">{formatMoney(s.pending_amount)} due</span>
              </ShallowLink>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }
  return (
    <Dialog key={chosen.subscription_id} title="Record payment" closeHref={path}>
      <p className="num mb-5 rounded-control bg-surface px-4 py-3 text-ink">
        {chosen.plan_name}: <strong>{formatMoney(chosen.pending_amount)}</strong> due of {formatMoney(chosen.total_amount)}
      </p>
      <ActionForm action={recordPayment.bind(null, details.member.id)} submitLabel="Record payment">
        <input type="hidden" name="subscription_id" value={chosen.subscription_id} />
        <Field label="Amount (₹)" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" max={chosen.pending_amount} defaultValue={chosen.pending_amount} />
        <Field label="Date paid" name="payment_date" type="date" optional hint="Leave empty for today." />
      </ActionForm>
    </Dialog>
  );
}

function RenewDialog({ details, path }: { details: MemberDetails; path: string }) {
  const list = useActivePlans();
  const { member, actions, subscriptions } = details;
  const { extraDays, planDue, canRejoin } = whatIsOwed(details);
  const title = canRejoin ? `Rejoin ${member.name}` : member.status === "Inactive" ? `Make ${member.name} active` : `Renew ${member.name}`;
  if (actions.has_pending && !canRejoin) {
    return (
      <Dialog title={title} closeHref={path}>
        <p className="mb-6">Collect the pending {formatMoney(planDue || actions.pending_amount)} first. Then you can choose a new plan.</p>
        <ButtonLink shallow href={`${path}?dialog=pay`} replace>Record payment</ButtonLink>
      </Dialog>
    );
  }
  const plans = list.data;
  if (!plans) return <Dialog title={title} closeHref={path}><Waiting on={[list]} size="part" /></Dialog>;
  if (plans.length === 0) {
    return (
      <Dialog title={title} closeHref={path}>
        <EmptyState title="Create a plan first" action={<ButtonLink href="/plans?edit=new">Create plan</ButtonLink>} />
      </Dialog>
    );
  }
  const left = actions.days_remaining;
  const lastEnd = subscriptions.map((s) => s.expiry_date).sort().at(-1);
  // Today comes from the database's own count, so both agree on the date.
  const ended = lastEnd && actions.overdue_days ? { on: lastEnd, today: addDays(lastEnd, actions.overdue_days) } : undefined;
  return (
    <Dialog title={title} closeHref={path}>
      <ActionForm
        action={(canRejoin ? rejoinMember : renewMember).bind(null, member.id)}
        submitLabel={canRejoin ? "Rejoin" : member.status === "Inactive" ? "Make active" : "Renew"}
      >
        <PlanFields
          plans={plans}
          ended={ended}
          notBefore={lastEnd}
          extraDays={canRejoin ? {
            due: extraDays.reduce((sum, s) => sum + s.pending_amount, 0),
            from: extraDays.map((s) => s.start_date).sort()[0],
            to: extraDays.map((s) => s.expiry_date).sort().at(-1)!,
          } : undefined}
          startHint={left ? `Leave empty to start when the current plan ends, on ${formatDate(lastEnd)}. It can't start earlier, because those days are already paid for.` : "Leave empty to start today."}
        />
      </ActionForm>
    </Dialog>
  );
}
