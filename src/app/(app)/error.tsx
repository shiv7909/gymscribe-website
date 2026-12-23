"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button, EmptyState } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <EmptyState
      heading="h1"
      title="This page didn't load"
      action={
        <Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Try again</Button>
      }
    >
      Your data is safe. Check your connection and try again.
    </EmptyState>
  );
}
