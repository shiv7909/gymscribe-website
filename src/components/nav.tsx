"use client";

import { BarChart3, CalendarClock, Home, Plus, Settings, Tags, Users, type LucideIcon } from "lucide-react";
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
    <ul>
      {[...main, ...more].map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={isCurrent(href) ? "page" : undefined}
            className="flex min-h-16 flex-col items-center justify-center gap-1 border-l-4 border-transparent text-xs font-normal text-muted hover:bg-surface hover:text-ink aria-[current]:border-primary aria-[current]:font-bold aria-[current]:text-primary lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-5 lg:text-sm"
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
        className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-normal text-muted aria-[current]:font-bold aria-[current]:text-primary"
      >
        <Icon size={20} aria-hidden="true" />
        {label}
      </Link>
    </li>
  );
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <ul className="flex items-center">
        {main.slice(0, 2).map(tab)}
        <li className="flex flex-1 justify-center">
          <Link
            href="/members/new"
            aria-label="Add member"
            className="flex size-12 items-center justify-center bg-primary text-white active:bg-primary-active"
          >
            <Plus size={24} aria-hidden="true" />
          </Link>
        </li>
        {main.slice(2).map(tab)}
      </ul>
    </nav>
  );
}
