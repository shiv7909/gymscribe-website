"use client";

import { useRef, useState, useTransition } from "react";
import { Button, Field, FormError } from "@/components/ui";
import { renameGym } from "@/lib/actions/gym";

/** The gym's one name, for its website, receipts and the app. It is saved on its own, not with the website's draft. */
export function GymName({ name }: { name: string }) {
  const [typed, setTyped] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const change = useRef<HTMLButtonElement>(null);
  const close = () => { setTyped(undefined); setError(undefined); setTimeout(() => change.current?.focus()); };

  function save() {
    if (typed === undefined || pending) return;
    if (!typed.trim()) return setError("Enter the gym name.");
    if (typed.trim() === name) return close();
    start(async () => {
      const result = await renameGym(typed).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." }));
      if (result.error) return setError(result.error);
      close();
    });
  }

  if (typed === undefined)
    return (
      <div className="flex items-center justify-between gap-4 rounded-control border border-line px-4 py-2">
        <p className="min-w-0"><span className="block text-sm text-muted">Gym name</span><span className="block font-bold break-words text-ink">{name}</span></p>
        <button ref={change} type="button" onClick={() => setTyped(name)} className="min-h-11 shrink-0 text-sm font-bold text-link hover:underline">Change<span className="sr-only"> gym name</span></button>
      </div>
    );
  return (
    <div className="space-y-3 rounded-control border border-line p-4">
      {/* Inside the maker's own form, so Enter saves the name and does not go to the next question */}
      <Field
        label="Gym name" name="new-gym-name" optional={false} required={false} autoFocus maxLength={80} autoComplete="organization" value={typed} hint="It also changes on receipts and WhatsApp messages."
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") close(); }}
      />
      <FormError>{error}</FormError>
      <div className="flex gap-2">
        <Button busy={pending} onClick={save}>{pending ? "Saving…" : "Save name"}</Button>
        <Button variant="secondary" disabled={pending} onClick={close}>Cancel</Button>
      </div>
    </div>
  );
}
