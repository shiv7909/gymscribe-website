"use client";

import { useEffect, useState } from "react";
import { Avatar, buttonClass } from "@/components/ui";

/** Phones offer the camera as well as saved photos for this kind of field. */
export function PhotoField({ name, src }: { name: string; src?: string | null }) {
  const [preview, setPreview] = useState<string>();
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <div className="flex items-center gap-5">
      <Avatar name={name} src={preview ?? src} size={80} />
      <label className={`${buttonClass("secondary", true)} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}>
        {preview || src ? "Change photo" : "Add photo"}
        <input
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : undefined);
          }}
        />
      </label>
    </div>
  );
}
