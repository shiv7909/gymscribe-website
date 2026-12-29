"use client";

import { useState } from "react";
import { Choice, Field, Select } from "@/components/ui";
import { addMonths, formatDate, formatMoney, monthsBetween, plural } from "@/lib/format";
import type { Plan } from "@/lib/types";

/** Puts a wrong payment right, or removes it. */
export function CorrectPaymentFields({ amount, date, max }: { amount: number; date: string; max: number }) {
  const [remove, setRemove] = useState(false);
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">What is wrong?</legend>
        <div className="divide-y divide-line overflow-hidden rounded-control border border-control">
          <Choice name="fix" value="change" checked={!remove} onChange={() => setRemove(false)} title="The amount or the date" detail="Enter what was really paid." />
          <Choice name="fix" value="remove" checked={remove} onChange={() => setRemove(true)} title="It was never paid" detail={`Remove it. ${formatMoney(amount)} becomes due again.`} />
        </div>
      </fieldset>
      {!remove && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Amount (₹)" name="amount" type="number" inputMode="decimal" min="0.01" max={max} step="0.01" defaultValue={amount} hint={`Up to ${formatMoney(max)}.`} />
          <Field label="Date paid" name="payment_date" type="date" defaultValue={date} />
        </div>
      )}
    </>
  );
}

type Current = { planId: string | null; name: string; price: number; discount: number; start: string; end: string; paid: number };

/** Puts the current membership right, or undoes it when it was a renewal. */
export function CorrectMembershipFields({ plans, current, previous }: {
  plans: Pick<Plan, "id" | "plan_name" | "price" | "duration_months">[];
  current: Current;
  /** The plan before this one, and the last day already sold. */
  previous?: { name: string; end: string; paidUntil: string };
}) {
  const [undo, setUndo] = useState(false);
  const [planId, setPlanId] = useState("");
  const [start, setStart] = useState(current.start);
  const [discount, setDiscount] = useState(String(current.discount));

  // The plan they have keeps the price and length it was sold with, even if the plan has changed since.
  const sold = { id: "", plan_name: current.name, price: current.price, duration_months: monthsBetween(current.start, current.end) };
  const options = [sold, ...plans.filter((plan) => plan.id !== current.planId)];
  const plan = options.find((option) => option.id === planId) ?? sold;
  const total = Math.max(0, plan.price - (Number(discount) || 0));

  return (
    <>
      {previous && (
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-ink">What is wrong?</legend>
          <div className="num divide-y divide-line overflow-hidden rounded-control border border-control">
            <Choice name="fix" value="change" checked={!undo} onChange={() => setUndo(false)} title="The plan, date or discount" detail="Enter the right details." />
            <Choice
              name="fix" value="undo" checked={undo} onChange={() => setUndo(true)} title="They didn't renew"
              detail={`Undo this renewal${current.paid > 0 ? ` and remove its payments, ${formatMoney(current.paid)}` : ""}. They go back to ${previous.name}, ending ${formatDate(previous.end)}.`}
            />
          </div>
        </fieldset>
      )}
      {!undo && (
        <>
          <Select label="Plan" name="plan_id" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.plan_name}, {formatMoney(option.price)} for {plural(option.duration_months, "month")}
              </option>
            ))}
          </Select>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Start date" name="start_date" type="date" value={start} onChange={(e) => setStart(e.target.value)}
              min={previous && [previous.paidUntil, current.start].sort()[0]}
              hint={previous && `Not before ${formatDate(previous.paidUntil)}. Days before that are already sold.`}
            />
            <Field
              label="Discount (₹)" name="discount" type="number" inputMode="decimal" min={0} max={plan.price} step="0.01"
              value={discount} onChange={(e) => setDiscount(e.target.value)}
            />
          </div>
          <p aria-live="polite" className="num rounded-control bg-surface px-4 py-3 text-ink">
            {start && <>Runs <strong>{formatDate(start)}</strong> to <strong>{formatDate(addMonths(start, plan.duration_months))}</strong>. </>}
            Total <strong>{formatMoney(total)}</strong>, paid {formatMoney(current.paid)}
            {total >= current.paid
              ? <>, due <strong>{formatMoney(total - current.paid)}</strong>.</>
              : <span className="text-bad">. That is more than this total, so correct the payment first.</span>}
          </p>
        </>
      )}
    </>
  );
}
