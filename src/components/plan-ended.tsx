import { ButtonLink } from "@/components/ui";

/** Shown in place of a form when the gym's own GymScribe plan has ended. */
export const planEnded = {
  title: "Your GymScribe plan has ended",
  text: "Renew GymScribe to add or update members, renew them and record payments. Everything you saved is safe, and you can still see it.",
  action: <ButtonLink href="/settings/billing">Renew GymScribe</ButtonLink>,
};
