"use client";

import { AddMemberForm } from "@/components/add-member-form";
import { useData } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { planEnded } from "@/components/plan-ended";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export function NewMemberView() {
  const [status, list] = [useData("status"), useData("plans")];
  const gym = status.data;
  const plans = list.data?.filter((plan) => plan.is_active);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add member" back={{ href: "/members", label: "Members" }} />
      {!gym || !plans ? (
        <Waiting on={[status, list]} size="part" />
      ) : gym.is_expired ? (
        <EmptyState title={planEnded.title} action={planEnded.action}>{planEnded.text}</EmptyState>
      ) : plans.length === 0 ? (
        <EmptyState title="Create a plan first" action={<ButtonLink href="/plans?edit=new">Create plan</ButtonLink>}>
          Every member needs a plan, such as 1 month for ₹1,000.
        </EmptyState>
      ) : (
        <AddMemberForm gymId={gym.gym_id} plans={plans} />
      )}
    </div>
  );
}
