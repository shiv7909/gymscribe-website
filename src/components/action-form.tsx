"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRefresh } from "@/components/app-data";
import { useCloseDialog } from "@/components/dialog";
import { Button, FormError } from "@/components/ui";
import { useToast } from "@/components/toast";
import { goShallow, samePage } from "@/lib/shallow";
import type { FormAction } from "@/lib/types";

/**
 * Runs a server action and shows what came back. Uses onSubmit instead of the
 * form's action prop because React clears the fields after an action, which
 * would lose what was typed when there is an error to fix.
 */
export function ActionForm({
  action,
  prepare,
  submitLabel,
  pendingLabel = "Saving…",
  variant,
  cancel,
  cancelLabel = "Cancel",
  children,
  className = "space-y-5",
}: {
  action: FormAction;
  /** Runs in the browser first, for example to upload a photo. */
  prepare?: (form: FormData) => Promise<void>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "danger";
  /** A button next to the first one, for a form on its own page. */
  cancel?: ReactNode;
  /** What the button that closes the dialog says. Only shown inside a dialog. */
  cancelLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const refresh = useRefresh();
  const closeDialog = useCloseDialog();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setError(undefined);
    start(async () => {
      try {
        await prepare?.(form);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't upload the photo. Try again.");
        return;
      }
      let result;
      try {
        result = await action(form);
      } catch {
        setError("Couldn't reach the server. Check your connection, then see if the change was saved before trying again.");
        return;
      }
      // Nothing comes back when the action itself sends the person to another page.
      if (!result) return;
      if (result.error) return setError(result.error);
      await refresh(result.href);
      if (result.notice) toast(result.notice);
      if (!result.href) return;
      if (samePage(result.href)) goShallow(result.href, { replace: true });
      else router.replace(result.href);
    });
  }

  return (
    <form onSubmit={submit} className={className} aria-busy={pending}>
      {children}
      <FormError>{error}</FormError>
      {/* In a long dialog the buttons stay in sight at the bottom. The margins cancel the dialog's own padding. */}
      <div className="flex flex-wrap gap-3 pt-1 in-[dialog]:sticky in-[dialog]:bottom-0 in-[dialog]:z-10 in-[dialog]:-mx-5 in-[dialog]:-mb-5 in-[dialog]:bg-raised in-[dialog]:px-5 in-[dialog]:pt-3 in-[dialog]:pb-5 sm:in-[dialog]:-mx-6 sm:in-[dialog]:-mb-6 sm:in-[dialog]:px-6 sm:in-[dialog]:pb-6">
        <Button type="submit" variant={variant} busy={pending} className="max-sm:grow">
          {pending ? pendingLabel : submitLabel}
        </Button>
        {cancel}
        {closeDialog && <Button variant="secondary" disabled={pending} onClick={closeDialog}>{cancelLabel}</Button>}
      </div>
    </form>
  );
}
