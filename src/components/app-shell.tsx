"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useData } from "@/components/app-data";
import { Loading } from "@/components/loading";
import { Avatar } from "@/components/ui";
import { formatDate, plural } from "@/lib/format";

/** The gym's first letter, and its name where there is room. */
export function GymLink({ withName, className }: { withName?: boolean; className: string }) {
  const { data: gym } = useData("status");
  const name = gym?.gym_name ?? "";
  return (
    <Link href="/settings" aria-label={withName ? undefined : "Settings"} className={className}>
      {name ? <Avatar name={name} size={36} /> : <span className="size-9 rounded-[50%] bg-primary-tint" />}
      {withName && <span className="truncate max-lg:sr-only">{name || "Settings"}</span>}
    </Link>
  );
}

/** Someone who has no gym yet sets it up first. */
export function NeedsGym({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: gym } = useData("status");
  const missing = gym?.has_profile === false;
  useEffect(() => {
    if (missing) router.replace("/onboarding");
  }, [missing, router]);
  return missing ? <Loading /> : children;
}

export function PlanNotice() {
  const { data: gym } = useData("status");
  if (!gym?.has_profile || (!gym.is_expired && gym.days_left > 7)) return null;
  return (
    <p className="mx-4 rounded-control bg-warn-tint px-4 py-3 text-sm font-normal text-ink md:mx-8 md:mt-3 print:hidden">
      {gym.is_expired
        ? `Your GymScribe plan ended on ${formatDate(gym.expiry_date)}. You can still see everything, but you can't add or update members, renew them or record payments.`
        : gym.days_left === 0 ? "Your GymScribe plan ends today." : `Your GymScribe plan ends in ${plural(gym.days_left, "day")}.`}{" "}
      <Link href="/settings/billing" className="font-bold underline underline-offset-4">{gym.is_expired ? "Renew GymScribe" : "See your plan"}</Link>
    </p>
  );
}
