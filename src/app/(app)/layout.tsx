import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { SideNav, TabBar } from "@/components/nav";
import { Shortcuts } from "@/components/shortcuts";
import { ToastProvider } from "@/components/toast";
import { Avatar } from "@/components/ui";
import { requireGym } from "@/lib/data/gym";
import { formatDate, plural } from "@/lib/format";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const gym = await requireGym();

  return (
    <ToastProvider>
      <a
        href="#main"
        className="sr-only bg-white font-bold text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:p-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col overflow-y-auto border-r border-line bg-white md:flex lg:w-60 print:hidden">
        <Link href="/dashboard" className="flex h-20 items-center justify-center lg:justify-start lg:px-6">
          <span className="lg:hidden"><Logo name={false} /></span>
          <span className="max-lg:hidden"><Logo /></span>
        </Link>
        <nav aria-label="Main" className="grow"><SideNav /></nav>
        <Shortcuts />
        <Link
          href="/settings"
          className="flex min-h-18 items-center gap-3 border-t border-line px-5 text-sm font-bold text-ink hover:bg-surface max-lg:justify-center max-lg:px-0"
        >
          <Avatar name={gym.gym_name} size={36} />
          <span className="truncate max-lg:sr-only">{gym.gym_name}</span>
        </Link>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white px-4 md:hidden print:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <Link href="/settings" aria-label="Settings" className="flex size-11 items-center justify-center">
          <Avatar name={gym.gym_name} size={36} />
        </Link>
      </header>

      <div className="md:pl-20 lg:pl-60 print:pl-0">
        {gym.is_expired ? (
          <PlanNotice link="Renew GymScribe">
            Your GymScribe plan ended on {formatDate(gym.expiry_date)}. You can still see everything, but you can&apos;t add or
            update members, renew them or record payments.
          </PlanNotice>
        ) : (
          gym.days_left <= 7 && (
            <PlanNotice>
              {gym.days_left === 0
                ? "Your GymScribe plan ends today."
                : `Your GymScribe plan ends in ${plural(gym.days_left, "day")}.`}
            </PlanNotice>
          )
        )}
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-6xl px-4 pt-6 pb-28 outline-none md:px-8 md:pt-10 md:pb-16 print:p-0"
        >
          {children}
        </main>
      </div>
      <TabBar />
    </ToastProvider>
  );
}

const PlanNotice = ({ link = "See your plan", children }: { link?: string; children: React.ReactNode }) => (
  <p className="border-b border-line bg-warn-tint px-4 py-3 text-sm font-normal text-ink md:px-8 print:hidden">
    {children}{" "}
    <Link href="/settings/billing" className="font-bold underline underline-offset-4">{link}</Link>
  </p>
);
