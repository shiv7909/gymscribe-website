import { ButtonLink } from "@/components/ui";

type Props = { memberId: string; name: string; pending: number; subscriptionId?: string; off: boolean };

/** The next step for a member whose plan is ending: collect what is due first, then renew. */
export const RenewButton = ({ memberId, name, pending, subscriptionId, off }: Props) =>
  pending > 0 ? (
    <ButtonLink small off={off} aria-label={`Record payment for ${name}`} href={`/members/${memberId}?dialog=pay${subscriptionId ? `&sub=${subscriptionId}` : ""}`}>Record payment</ButtonLink>
  ) : (
    <ButtonLink small off={off} aria-label={`Renew ${name}`} href={`/members/${memberId}?dialog=renew`}>Renew</ButtonLink>
  );
