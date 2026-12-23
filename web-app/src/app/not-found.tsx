import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24">
      <EmptyState heading="h1" title="Page not found" action={<ButtonLink href="/">Go to the home page</ButtonLink>}>
        The address may be wrong, or the page may have moved.
      </EmptyState>
    </main>
  );
}
