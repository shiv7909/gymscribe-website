"use client";

import { notFound, useParams } from "next/navigation";
import { useData, useMember, usePhotos } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { EditMemberForm } from "@/components/member-form";
import { planEnded } from "@/components/plan-ended";
import { EmptyState, PageHeader } from "@/components/ui";
import { updateMember } from "@/lib/actions/members";

export function EditMemberView() {
  const { id } = useParams<{ id: string }>();
  const [status, found] = [useData("status"), useMember(id)];
  const photos = usePhotos([found.data?.member.profile_url]);
  if (found.data === null) notFound();
  if (!status.data || !found.data) return <Waiting on={[status, found]} />;
  const [gym, { member }] = [status.data, found.data];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Edit member" back={{ href: `/members/${id}`, label: member.name }} />
      {gym.is_expired ? (
        <EmptyState title={planEnded.title} action={planEnded.action}>{planEnded.text}</EmptyState>
      ) : (
        <EditMemberForm action={updateMember.bind(null, id)} gymId={gym.gym_id} member={member} photo={photos.get(member.profile_url ?? "")} />
      )}
    </div>
  );
}
