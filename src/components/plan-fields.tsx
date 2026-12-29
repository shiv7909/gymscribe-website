"use client";

import { useState } from "react";
import { Button, Choice, Field, Select } from "@/components/ui";
import { addMonths, formatDate, formatMoney, plural } from "@/lib/format";
import type { Plan } from "@/lib/types";

type PlanOption = Pick<Plan, "id" | "plan_name" | "price" | "duration_months">;

/** The member's last plan, when it has already ended. */
type Ended = { on: string; today: string };

/** Unpaid days the member trained after their last plan ended. */
type ExtraDays = { due: number; from: string; to: string };

/** Plan, discount and amount paid, with the total worked out as you type. */
export function PlanFields({ plans, startHint, notBefore, ended, extraDays }: { plans: PlanOption[]; startHint: string; notBefore?: string; ended?: Ended; extraDays?: ExtraDays }) {
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [discount, setDiscount] = useState("");
  const [paid, setPaid] = useState("");
  const [extraPaid, setExtraPaid] = useState(extraDays?.due ?? 0);

  const plan = plans.find((option) => option.id === planId);
  const price = Number(plan?.price ?? 0);
  const total = Math.max(0, price - (Number(discount) || 0));
  const balance = Math.max(0, total - (Number(paid) || 0));

  return (
    <>
      {extraDays && <ExtraDaysChoice extraDays={extraDays} onChange={setExtraPaid} />}
      <Select label={extraDays ? "New plan" : "Plan"} name="plan_id" value={planId} onChange={(e) => setPlanId(e.target.value)}>
        {plans.map((plan) => (
          <option key={plan.id} value={plan.id}>
            {plan.plan_name}, {formatMoney(plan.price)} for {plural(plan.duration_months, "month")}
          </option>
        ))}
      </Select>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Discount (₹)" name="discount" type="number" inputMode="decimal" min={0} max={price} step="0.01"
          optional value={discount} onChange={(e) => setDiscount(e.target.value)}
        />
        <Field
          label="Paid now (₹)" name="amount_paid" type="number" inputMode="decimal" min={0} max={total} step="0.01"
          value={paid} onChange={(e) => setPaid(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-control bg-surface px-4 py-3">
        <p aria-live="polite" className="num text-ink">
          Total <strong>{formatMoney(total)}</strong>
          {paid !== "" && <>, still due <strong>{formatMoney(balance)}</strong></>}
        </p>
        <Button variant="secondary" small onClick={() => setPaid(String(total))}>Mark as paid in full</Button>
      </div>
      {ended ? (
        <StartChoice ended={ended} months={plan?.duration_months ?? 0} />
      ) : (
        <Field label="Start date" name="start_date" type="date" optional min={notBefore} hint={startHint} />
      )}
      {extraDays && (
        <p aria-live="polite" className="num bg-primary-tint px-4 py-3 text-ink">
          They pay today: <strong>{formatMoney(extraPaid + (Number(paid) || 0))}</strong>
          <span className="block text-sm">{formatMoney(extraPaid)} for extra days, {formatMoney(Number(paid) || 0)} for the new plan</span>
        </p>
      )}
    </>
  );
}

/** Extra days are always settled on rejoining: paid in full, or reduced by the owner. */
function ExtraDaysChoice({ extraDays: { due, from, to }, onChange }: { extraDays: ExtraDays; onChange: (paid: number) => void }) {
  const [concession, setConcession] = useState(false);
  const [typed, setTyped] = useState("");
  const pays = Number(typed) || 0;

  return (
    <>
      <fieldset>
        <legend className="num mb-2 text-sm font-bold text-ink">
          Extra days, {formatDate(from)} to {formatDate(to)}: {formatMoney(due)}
        </legend>
        <div className="divide-y divide-line overflow-hidden rounded-control border border-control">
          <Choice
            name="settle" value="all" checked={!concession} title={`Collect all of it, ${formatMoney(due)}`} detail="No concession."
            onChange={() => { setConcession(false); onChange(due); }}
          />
          <Choice
            name="settle" value="concession" checked={concession} title="Give a concession" detail="You decide how much they pay. The rest is let go."
            onChange={() => { setConcession(true); onChange(pays); }}
          />
        </div>
      </fieldset>
      {concession ? (
        <Field
          label="They pay for the extra days (₹)" name="extra_paid" type="number" inputMode="decimal" min={0} max={due} step="0.01" value={typed}
          onChange={(e) => { setTyped(e.target.value); onChange(Number(e.target.value) || 0); }}
          hint={typed === "" ? "Enter 0 to let go of all of it." : `You let go of ${formatMoney(Math.max(0, due - pays))}.`}
        />
      ) : (
        <input type="hidden" name="extra_paid" value={due} />
      )}
    </>
  );
}

type Start = "today" | "ended" | "other";

/** After a gap, only the owner knows if the member took a break or kept training without paying. */
function StartChoice({ ended, months }: { ended: Ended; months: number }) {
  const [choice, setChoice] = useState<Start>("today");
  const [other, setOther] = useState("");

  // Starting that far back would sell a plan that is already over.
  const tooLongAgo = addMonths(ended.on, months) < ended.today;
  const from = choice === "ended" && tooLongAgo ? "today" : choice;
  const start = { today: ended.today, ended: ended.on, other }[from];
  const end = start && addMonths(start, months);

  const radio = (value: Start) => ({ name: "start_from", value, checked: from === value, onChange: () => setChoice(value) });

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-ink">Start from</legend>
      <div className="num divide-y divide-line overflow-hidden rounded-control border border-control">
        <Choice {...radio("today")} title={`Today, ${formatDate(ended.today)}`} detail="They took a break. The gap is not charged." />
        <Choice
          {...radio("ended")}
          title={`When the last plan ended, ${formatDate(ended.on)}`}
          detail={tooLongAgo ? "Too long ago for this plan. It would already be over." : "They kept training. The days since then count."}
          disabled={tooLongAgo}
        />
        <Choice {...radio("other")} title="Another date" detail="For example, the day they came back." />
      </div>
      {from === "other" ? (
        <div className="mt-4">
          <Field label="Start date" name="start_date" type="date" min={ended.on} value={other} onChange={(e) => setOther(e.target.value)} />
        </div>
      ) : (
        // Left empty for today, so the database decides what today is.
        <input type="hidden" name="start_date" value={from === "ended" ? ended.on : ""} />
      )}
      <p aria-live="polite" className="num mt-4 text-sm text-ink">
        {end && (
          <>
            New plan: <strong>{formatDate(start)}</strong> to <strong>{formatDate(end)}</strong>
            {end < ended.today && <span className="text-bad">. This plan would already be over.</span>}
          </>
        )}
      </p>
    </fieldset>
  );
}
