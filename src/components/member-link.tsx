"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useReadMember } from "@/components/app-data";

/** Opens a member's page. Reading starts at the touch, before the finger lifts. */
export function MemberLink({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const read = useReadMember();
  return <Link href={`/members/${id}`} onPointerDown={() => read(id)} className={className}>{children}</Link>;
}

/**
 * A table row that opens a member wherever it is tapped. It doesn't stretch the link over the row, because Safari 17
 * and older can't hold that inside a table row: it covered the whole page, so every tab opened the last member.
 */
export function MemberTableRow({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const read = useReadMember();
  const router = useRouter();
  return (
    <tr
      className={className}
      onPointerDown={() => read(id)}
      onClick={(event) => {
        if ((event.target as Element).closest("a") || window.getSelection()?.toString()) return; // the link works by itself
        router.push(`/members/${id}`);
      }}
    >
      {children}
    </tr>
  );
}
