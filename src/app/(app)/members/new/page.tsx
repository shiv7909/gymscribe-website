import type { Metadata } from "next";
import { MemberForm } from "@/components/member-form";
import { PlanFields } from "@/components/plan-fields";
import { planEnded } from "@/components/plan-ended";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { addMember } from "@/lib/actions/members";
import { getPlans, requireGym } from "@/lib/data/gym";

export const metadata: Metadata = { title: "Add member" };

export default async function NewMemberPage() {
  const [gym, plans] = await Promise.all([requireGym(), getPlans({ activeOnly: true })]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add member" back={{ href: "/members", label: "Members" }} />
      {gym.is_expired ? (
        <EmptyState title={planEnded.title} action={planEnded.action}>{planEnded.text}</EmptyState>
      ) : plans.length === 0 ? (
        <EmptyState title="Create a plan first" action={<ButtonLink href="/plans?edit=new">Create plan</ButtonLink>}>
          Every member needs a plan, such as 1 month for ₹1,000.
        </EmptyState>
      ) : (
        <MemberForm
          action={addMember}
          gymId={gym.gym_id}
          submitLabel="Add member"
          cancel={<ButtonLink href="/members" variant="secondary">Cancel</ButtonLink>}
        >
          <PlanFields plans={plans} startHint="Leave empty to start today." />
          <p className="text-sm text-muted">
            The member gets a welcome message on WhatsApp automatically.
          </p>
        </MemberForm>
      )}
    </div>
  );
}
