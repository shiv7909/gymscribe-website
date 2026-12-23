import type { Metadata } from "next";
import { MemberForm } from "@/components/member-form";
import { planEnded } from "@/components/plan-ended";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { updateMember } from "@/lib/actions/members";
import { signUrl } from "@/lib/data/files";
import { requireGym } from "@/lib/data/gym";
import { getMember } from "@/lib/data/members";

export const metadata: Metadata = { title: "Edit member" };

export default async function EditMemberPage({ params }: PageProps<"/members/[id]/edit">) {
  const { id } = await params;
  const [gym, { member }] = await Promise.all([requireGym(), getMember(id)]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Edit member" back={{ href: `/members/${id}`, label: member.name }} />
      {gym.is_expired ? (
        <EmptyState title={planEnded.title} action={planEnded.action}>{planEnded.text}</EmptyState>
      ) : (
        <MemberForm
          action={updateMember.bind(null, id)}
          gymId={gym.gym_id}
          member={member}
          photo={await signUrl(member.profile_url)}
          submitLabel="Save changes"
          cancel={<ButtonLink href={`/members/${id}`} variant="secondary">Cancel</ButtonLink>}
        />
      )}
    </div>
  );
}
