"use client";

import { Button, EmptyState } from "@/components/ui";

export default function RootError() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24">
      <EmptyState heading="h1" title="This page didn't load" action={<Button onClick={() => location.reload()}>Try again</Button>}>
        Check your connection and try again.
      </EmptyState>
    </main>
  );
}
