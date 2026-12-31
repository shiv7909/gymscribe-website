import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export const AuthPage = ({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) => (
  <main className="relative isolate flex min-h-dvh flex-col justify-center px-4 pt-8 pb-[calc(2rem+var(--badge))] lg:px-[8vw]">
    <div aria-hidden="true" className="gym fixed inset-0 -z-10" />
    <div className="mx-auto w-full max-w-md animate-enter rounded-card border border-white/15 bg-panel/85 light:bg-panel p-6 shadow-float backdrop-blur-xl sm:p-9 lg:mr-0">
      <Link href="/" className="mb-8 inline-flex"><Logo size={36} /></Link>
      <h1 className="text-[1.625rem] leading-tight font-light tracking-tight">{title}</h1>
      {intro && <p className="mt-3 text-body">{intro}</p>}
      <div className="mt-8">{children}</div>
    </div>
  </main>
);
