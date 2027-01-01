"use client";

import { useRef, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { PhotoField } from "@/components/photo-field";
import { ButtonLink, Field, Select, TextArea } from "@/components/ui";
import type { FormAction, MemberDetails } from "@/lib/types";
import { uploadMemberPhoto } from "@/lib/upload";

type Member = MemberDetails["member"];

/** Swaps the chosen photo in a form for the link to it, once it is uploaded. */
export function usePhotoUpload(gymId: string) {
  // Kept so that fixing a typo and saving again doesn't upload the same photo twice.
  const uploaded = useRef<{ key: string; url: string }>(undefined);
  return async (form: FormData) => {
    const file = form.get("photo");
    form.delete("photo");
    if (!(file instanceof File) || !file.size) return;
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (uploaded.current?.key !== key) {
      uploaded.current = { key, url: await uploadMemberPhoto(gymId, file) };
    }
    form.set("photo_url", uploaded.current.url);
  };
}

export const MemberFields = ({ member, person, photo, children }: {
  member?: Member; photo?: string | null; children?: ReactNode;
  /** Someone new whose name and number are known already. */
  person?: { name: string; phone: string };
}) => (
  <>
    <PhotoField name={member?.name ?? ""} src={photo} />
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Name" name="name" autoComplete="off" defaultValue={(member ?? person)?.name} />
      <Field
        label="Phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={(member ?? person)?.phone}
        pattern="(\+?91|0)?[\s\-]*(\d[\s\-]*){10}" title="A 10-digit mobile number"
      />
    </div>
    {children}
    <div className="grid gap-5 sm:grid-cols-2">
      <Select label="Gender" name="gender" optional defaultValue={member?.gender ?? ""}>
        <option value="">Not set</option>
        <option>Male</option>
        <option>Female</option>
        <option>Other</option>
      </Select>
      <Field label="Date of birth" name="dob" type="date" optional defaultValue={member?.dob ?? ""} />
    </div>
    <Field label="Address" name="address" autoComplete="off" optional defaultValue={member?.address ?? ""} />
    <TextArea label="Notes" name="notes" optional defaultValue={member?.notes ?? ""} />
  </>
);

/** For someone who is already a member. New members are added in add-member-form.tsx. */
export function EditMemberForm({ action, gymId, member, photo }: { action: FormAction; gymId: string; member: Member; photo?: string | null }) {
  const uploadPhoto = usePhotoUpload(gymId);
  return (
    <ActionForm
      action={action} prepare={uploadPhoto} submitLabel="Save changes"
      cancel={<ButtonLink href={`/members/${member.id}`} variant="secondary">Cancel</ButtonLink>}
    >
      <MemberFields member={member} photo={photo} />
    </ActionForm>
  );
}
