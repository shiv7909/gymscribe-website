"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useReadMember } from "@/components/app-data";

/** Opens a member's page. Reading starts at the touch, before the finger lifts. */
export function MemberLink({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const read = useReadMember();
  return <Link href={`/members/${id}`} onPointerDown={() => read(id)} className={className}>{children}</Link>;
}
