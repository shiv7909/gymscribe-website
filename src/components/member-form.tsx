"use client";

import { useRef, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { PhotoField } from "@/components/photo-field";
import { Field, Select, TextArea } from "@/components/ui";
import type { FormAction, MemberDetails } from "@/lib/types";
import { uploadMemberPhoto } from "@/lib/upload";

export function MemberForm({
  action,
  gymId,
  member,
  photo,
  submitLabel,
  cancel,
  children,
}: {
  action: FormAction;
  gymId: string;
  member?: MemberDetails["member"];
  photo?: string | null;
  submitLabel: string;
  cancel: ReactNode;
  children?: ReactNode;
}) {
  // Kept so that fixing a typo and saving again doesn't upload the same photo twice.
  const uploaded = useRef<{ key: string; url: string }>(undefined);

  async function uploadPhoto(form: FormData) {
    const file = form.get("photo");
    form.delete("photo");
    if (!(file instanceof File) || !file.size) return;
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (uploaded.current?.key !== key) {
      uploaded.current = { key, url: await uploadMemberPhoto(gymId, file) };
    }
    form.set("photo_url", uploaded.current.url);
  }

  return (
    <ActionForm action={action} prepare={uploadPhoto} submitLabel={submitLabel} cancel={cancel}>
      <PhotoField name={member?.name ?? ""} src={photo} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" name="name" autoComplete="off" defaultValue={member?.name} />
        <Field
          label="Phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={member?.phone}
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
    </ActionForm>
  );
}
