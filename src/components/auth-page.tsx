import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export const AuthPage = ({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
    <Link href="/" className="mb-10 self-start"><Logo size={40} /></Link>
    <h1 className="text-[28px] leading-tight">{title}</h1>
    {intro && <p className="mt-2 text-muted">{intro}</p>}
    <div className="mt-8">{children}</div>
  </main>
);
