"use client";

import { useState, useTransition } from "react";
import { useRefresh } from "@/components/app-data";
import { useToast } from "@/components/toast";
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { saveBranding } from "@/lib/actions/gym";
import { uploadBranding } from "@/lib/upload";

export function BrandingUpload({
  kind, title, hint, src, gymId,
}: { kind: "logo" | "signature"; title: string; hint: string; src: string | null; gymId: string }) {
  const toast = useToast();
  const refresh = useRefresh();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function choose(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    start(async () => {
      try {
        const url = await uploadBranding(gymId, kind, file);
        const result = await saveBranding(kind === "logo" ? "logo_primary_url" : "signature_url", url);
        if (result.error) setError(result.error);
        else {
          await refresh();
          toast(`${title} updated`);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "The image didn't upload. Try again.");
      }
    });
  }

  return (
    <div>
      <h3 className="text-sm">{title}</h3>
      <p className="mt-1 mb-3 text-sm text-muted">{hint}</p>
      <div className="mb-3 flex h-28 items-center justify-center rounded-control border border-line paper p-3">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed links change every hour
          <img src={src} alt={`Current ${kind}`} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-sm text-muted">None yet</span>
        )}
      </div>
      <label className={`${buttonClass("secondary", true)} w-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}>
        {pending && <Spinner />}
        {pending ? "Uploading…" : `${src ? "Change" : "Add"} ${kind}`}
        <input
          type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={pending}
          onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }}
        />
      </label>
      <div className="mt-3"><FormError>{error}</FormError></div>
    </div>
  );
}
