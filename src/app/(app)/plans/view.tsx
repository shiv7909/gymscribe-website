"use client";

import { useSearchParams } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { useData } from "@/components/app-data";
import { Dialog } from "@/components/dialog";
import { Waiting } from "@/components/loading";
import { PlanToggle } from "@/components/plan-toggle";
import { ButtonLink, EmptyState, Field, PageHeader } from "@/components/ui";
import { savePlan } from "@/lib/actions/gym";
import { formatMoney, plural } from "@/lib/format";

export function PlansView() {
  const edit = useSearchParams().get("edit");
  const list = useData("plans");
  const plans = list.data;
  const editing = plans?.find((plan) => plan.id === edit);

  return (
    <>
      <PageHeader title="Plans" description="What members can buy. Turn a plan off to stop selling it. Current members keep it.">
        <ButtonLink shallow href="/plans?edit=new">Create plan</ButtonLink>
      </PageHeader>

      {!plans ? <Waiting on={[list]} size="part" /> : plans.length === 0 ? (
        <EmptyState title="No plans yet" action={<ButtonLink shallow href="/plans?edit=new">Create plan</ButtonLink>}>
          Create a plan so you can add members.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <li key={plan.id} className="flex flex-col rounded-card border border-line bg-panel p-5 lg:p-7">
              <h2 className="text-lg break-words">{plan.plan_name}</h2>
              <p className="num mt-3 text-3xl font-light tracking-tight text-ink">{formatMoney(plan.price)}</p>
              <p className="mt-1 text-sm text-muted">for {plural(plan.duration_months, "month")}</p>
              {plan.description && <p className="mt-3 text-sm">{plan.description}</p>}
              <div className="mt-auto flex items-center justify-between gap-4 pt-6">
                <PlanToggle id={plan.id} name={plan.plan_name} active={plan.is_active ?? false} />
                <ButtonLink shallow href={`/plans?edit=${plan.id}`} variant="secondary" small aria-label={`Edit ${plan.plan_name}`}>Edit</ButtonLink>
              </div>
            </li>
          ))}
        </ul>
      )}

      {(edit === "new" || editing) && (
        <Dialog title={editing ? "Edit plan" : "Create plan"} closeHref="/plans">
          <ActionForm action={savePlan.bind(null, editing?.id ?? null)} submitLabel={editing ? "Save changes" : "Create plan"} pendingLabel={editing ? "Saving…" : "Creating…"}>
            <Field label="Plan name" name="plan_name" placeholder="Monthly" defaultValue={editing?.plan_name} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Price (₹)" name="price" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={editing?.price} />
              <Field label="Length in months" name="duration_months" type="number" inputMode="numeric" min={1} max={120} step={1} defaultValue={editing?.duration_months} />
            </div>
            <Field label="Description" name="description" optional defaultValue={editing?.description ?? ""} />
            {editing && <p className="text-sm text-muted">Changes apply to new memberships only.</p>}
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
