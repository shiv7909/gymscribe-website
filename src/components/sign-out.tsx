"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { signOut } from "@/lib/actions/gym";

function Submit({ label, plain }: { label: string; plain?: boolean }) {
  const { pending } = useFormStatus();
  const text = pending ? "Signing out…" : label;
  return plain
    ? <button disabled={pending} className="min-h-11 text-sm font-bold text-link disabled:text-muted">{text}</button>
    : <Button type="submit" variant="secondary" busy={pending}>{text}</Button>;
}

export const SignOutButton = ({ label = "Sign out", plain }: { label?: string; plain?: boolean }) => (
  <form action={signOut}><Submit label={label} plain={plain} /></form>
);
