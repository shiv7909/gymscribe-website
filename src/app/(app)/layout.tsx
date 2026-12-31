import type { Metadata } from "next";
import { Globe } from "lucide-react";
import Link from "next/link";
import { AppData } from "@/components/app-data";
import { GymLink, NeedsGym, PlanNotice } from "@/components/app-shell";
import { Logo } from "@/components/logo";
import { SideNav, TabBar } from "@/components/nav";
import { Shortcuts } from "@/components/shortcuts";
import { ToastProvider } from "@/components/toast";
import { SUPABASE_URL } from "@/lib/env";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The same for every gym, so it can be sent at once. The browser fills in the gym's own data. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppData>
    <ToastProvider>
      <link rel="preconnect" href={SUPABASE_URL} crossOrigin="anonymous" />
      <a
        href="#main"
        className="sr-only rounded-full bg-panel font-bold text-link focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:p-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-3 left-3 z-30 hidden w-20 flex-col overflow-y-auto rounded-card border border-line bg-panel md:flex lg:w-60 print:hidden">
        <Link href="/dashboard" className="flex h-20 items-center justify-center lg:justify-start lg:px-6">
          <span className="lg:hidden"><Logo name={false} /></span>
          <span className="max-lg:hidden"><Logo /></span>
        </Link>
        <nav aria-label="Main" className="grow"><SideNav /></nav>
        <Shortcuts />
        <GymLink withName className="flex min-h-18 items-center gap-3 border-t border-line px-5 text-sm font-bold text-ink hover:bg-surface max-lg:justify-center max-lg:px-0" />
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-page/85 px-4 backdrop-blur-xl md:hidden print:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <div className="flex items-center gap-1">
          <Link href="/website" className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-ink"><Globe size={18} aria-hidden="true" />Website</Link>
          <GymLink className="flex size-11 items-center justify-center" />
        </div>
      </header>

      <div className="md:pl-23 lg:pl-63 print:pl-0">
        <PlanNotice />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(8rem+var(--badge))] outline-none md:px-8 md:pt-10 md:pb-[calc(4rem+var(--badge))] print:p-0"
        >
          <NeedsGym>{children}</NeedsGym>
        </main>
      </div>
      <TabBar />
    </ToastProvider>
    </AppData>
  );
}
