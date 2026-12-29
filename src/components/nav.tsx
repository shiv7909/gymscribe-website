"use client";

import { BarChart3, CalendarClock, Globe, Home, Plus, Settings, Tags, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: LucideIcon };

const main: Item[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/members", label: "Members", icon: Users },
  { href: "/renewals", label: "Renewals", icon: CalendarClock },
  { href: "/insights", label: "Reports", icon: BarChart3 },
];
const more: Item[] = [
  { href: "/website", label: "Website", icon: Globe },
  { href: "/plans", label: "Plans", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

const useCurrent = () => {
  const pathname = usePathname();
  return (href: string) =>
    pathname === href || (pathname.startsWith(`${href}/`) && pathname !== "/members/new");
};

export function SideNav() {
  const isCurrent = useCurrent();
  return (
    <ul className="space-y-1 px-2 lg:px-3">
      {[...main, ...more].map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={isCurrent(href) ? "page" : undefined}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-control text-xs font-normal text-muted transition-colors hover:bg-surface hover:text-ink aria-[current]:bg-primary-tint aria-[current]:font-bold aria-[current]:text-ink lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm"
          >
            <Icon size={20} aria-hidden="true" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TabBar() {
  const isCurrent = useCurrent();
  const tab = ({ href, label, icon: Icon }: Item) => (
    <li key={href} className="flex-1">
      <Link
        href={href}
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
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-full border border-line-strong/60 bg-raised/90 px-2 shadow-float backdrop-blur-xl md:hidden print:hidden"
    >
      <ul className="flex items-center">
        {main.slice(0, 2).map(tab)}
        <li className="flex flex-1 justify-center">
          <Link
            href="/members/new"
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
