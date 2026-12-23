import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <EmptyState heading="h1" title="We couldn't find that" action={<ButtonLink href="/members">See all members</ButtonLink>}>
      It may have been removed, or the link may be wrong.
    </EmptyState>
  );
}
