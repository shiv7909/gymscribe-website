"use client";

import { useState } from "react";
import { Choice, Field } from "@/components/ui";
import { daysBetween, suggestedAmount } from "@/lib/extra-days";
import { addDays, formatDate, formatMoney, plural } from "@/lib/format";

type LastPlan = { price: number; start: string; end: string };

/** Asks if the member kept training after their plan ended, and what they owe for it. */
export function LeftFields({ plan, today }: { plan: LastPlan; today: string }) {
  const [trained, setTrained] = useState(false);
  const [lastDay, setLastDay] = useState(today);
  const [typedAmount, setTypedAmount] = useState<string>();
  const [paid, setPaid] = useState("0");

  const firstDay = addDays(plan.end, 1);
  const days = lastDay ? daysBetween(plan.end, lastDay) : 0;
  const valid = days > 0 && lastDay <= today;
  // Follows the date until the owner types their own amount.
  const amount = typedAmount ?? (valid ? String(suggestedAmount(plan, days)) : "");
  const owed = Math.max(0, (Number(amount) || 0) - (Number(paid) || 0));

  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">Did they train after the plan ended on {formatDate(plan.end)}?</legend>
        <div className="divide-y divide-line overflow-hidden rounded-control border border-control">
          <Choice name="trained" value="no" checked={!trained} onChange={() => setTrained(false)} title="No" detail="Nothing extra to pay." />
          <Choice name="trained" value="yes" checked={trained} onChange={() => setTrained(true)} title="Yes" detail="Save the extra days, and what they owe for them." />
        </div>
      </fieldset>
      {trained && (
        <>
          <Field
            label="Last day they came" name="last_day" type="date" min={firstDay} max={today} value={lastDay}
            onChange={(e) => setLastDay(e.target.value)} hint={valid ? `${plural(days, "extra day")} after the plan ended.` : undefined}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Amount for these days (₹)" name="extra_amount" type="number" inputMode="decimal" min={0} step="0.01"
              value={amount} onChange={(e) => setTypedAmount(e.target.value)} hint="Worked out from their last plan. You can change it."
            />
            <Field
              label="Paid now (₹)" name="amount_paid" type="number" inputMode="decimal" min={0} max={Number(amount) || 0} step="0.01"
              value={paid} onChange={(e) => setPaid(e.target.value)}
            />
          </div>
          <p aria-live="polite" className="num rounded-control bg-surface px-4 py-3 text-ink">
            {owed > 0 ? <>They still owe <strong>{formatMoney(owed)}</strong>. You can settle it when they rejoin.</> : "Nothing left to pay for these days."}
          </p>
        </>
      )}
    </>
  );
}
