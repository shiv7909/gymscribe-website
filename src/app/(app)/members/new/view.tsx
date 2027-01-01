"use client";

import { useSearchParams } from "next/navigation";
import { AddMemberForm } from "@/components/add-member-form";
import { useData } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { planEnded } from "@/components/plan-ended";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export function NewMemberView() {
  const [status, list] = [useData("status"), useData("plans")];
  const asked = useSearchParams().get("enquiry");
  const enquiries = useData("enquiries");
  const gym = status.data;
  const plans = list.data?.filter((plan) => plan.is_active);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add member" back={{ href: "/members", label: "Members" }} />
      {!gym || !plans || (asked && !enquiries.data) ? (
        <Waiting on={asked ? [status, list, enquiries] : [status, list]} size="part" />
      ) : gym.is_expired ? (
        <EmptyState title={planEnded.title} action={planEnded.action}>{planEnded.text}</EmptyState>
      ) : plans.length === 0 ? (
        <EmptyState title="Create a plan first" action={<ButtonLink href="/plans?edit=new">Create plan</ButtonLink>}>
          Every member needs a plan, such as 1 month for ₹1,000.
        </EmptyState>
      ) : (
        <AddMemberForm gymId={gym.gym_id} plans={plans} enquiry={enquiries.data?.rows.find((row) => row.id === asked)} />
      )}
    </div>
  );
}
