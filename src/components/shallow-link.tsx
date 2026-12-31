"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { goShallow } from "@/lib/shallow";

/** A link to the same page with other filters, or with a dialog open. It opens at once, because nothing is asked of the server. */
export const ShallowLink = ({ replace, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) => (
  <Link
    {...props}
    prefetch={false}
    scroll={false}
    onNavigate={(event) => {
      event.preventDefault();
      goShallow(props.href, { replace });
    }}
  />
);
