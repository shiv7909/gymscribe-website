"use client";

import { BarChart3, CalendarClock, Dumbbell, Globe, Home, Inbox, Plus, Settings, Tags, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useData } from "@/components/app-data";

type Item = { href: string; label: string; icon: LucideIcon };

const main: Item[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/members", label: "Members", icon: Users },
  { href: "/renewals", label: "Renewals", icon: CalendarClock },
  { href: "/insights", label: "Reports", icon: BarChart3 },
];
/** Only for a gym that has a website, or had one. */
const enquiries: Item = { href: "/enquiries", label: "Enquiries", icon: Inbox };
const more: Item[] = [
  { href: "/training", label: "Training", icon: Dumbbell },
  { href: "/website", label: "Website", icon: Globe },
  { href: "/plans", label: "Plans", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Marks the tapped item at once, even when its page still has to arrive. */
function useCurrent() {
  const pathname = usePathname();
  const [tap, setTap] = useState<{ from: string; to: string }>();
  const at = tap?.from === pathname ? tap.to : pathname;
  return {
    isCurrent: (href: string) => at === href || (at.startsWith(`${href}/`) && at !== "/members/new"),
    onNavigate: (to: string) => () => setTap({ from: pathname, to }),
  };
}

export function SideNav() {
  const { isCurrent, onNavigate } = useCurrent();
  const { data } = useData("enquiries");
  const fresh = data?.rows.filter((row) => row.status === "new").length;
  const shown = data?.live || data?.rows.length ? [...main, enquiries, ...more] : [...main, ...more];
  return (
    <ul className="space-y-1 px-2 lg:px-3">
      {shown.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            onNavigate={onNavigate(href)}
            aria-current={isCurrent(href) ? "page" : undefined}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-control text-xs font-normal text-muted transition-colors hover:bg-surface hover:text-ink aria-[current]:bg-primary-tint aria-[current]:font-bold aria-[current]:text-ink lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm"
          >
            <Icon size={20} aria-hidden="true" />
            {label}
            {href === enquiries.href && !!fresh && <span className="num rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white lg:ml-auto">{fresh}<span className="sr-only"> new</span></span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TabBar() {
  const { isCurrent, onNavigate } = useCurrent();
  const tab = ({ href, label, icon: Icon }: Item) => (
    <li key={href} className="flex-1">
      <Link
        href={href}
        onNavigate={onNavigate(href)}
        aria-current={isCurrent(href) ? "page" : undefined}
        className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-normal text-muted transition-colors aria-[current]:font-bold aria-[current]:text-link"
      >
        <Icon size={20} aria-hidden="true" />
        {label}
      </Link>
    </li>
  );
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[max(0.75rem+var(--badge),env(safe-area-inset-bottom))] z-40 rounded-full border border-line-strong/60 bg-raised/90 px-2 shadow-float backdrop-blur-xl md:hidden print:hidden"
    >
      <ul className="flex items-center">
        {main.slice(0, 2).map(tab)}
        <li className="flex flex-1 justify-center">
          <Link
            href="/members/new"
            onNavigate={onNavigate("/members/new")}
            aria-label="Add member"
            className="flex size-12 items-center justify-center rounded-full bg-primary text-white transition duration-300 ease-glide active:scale-90"
          >
            <Plus size={24} aria-hidden="true" />
          </Link>
        </li>
        {main.slice(2).map(tab)}
      </ul>
    </nav>
  );
}
