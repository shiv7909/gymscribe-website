import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth-page";
import { LoginForm } from "@/components/login-form";
import { NeedHelp } from "@/components/need-help";
import { textLinkClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Start free for 30 days",
  description: "Sign up with your email and use GymScribe free for 30 days. No card needed.",
  alternates: { canonical: "/start" },
};

/** Where a new gym signs up. It is the same email code as signing in: the free days start once the gym is set up. */
export default function StartPage() {
  return (
    <AuthPage title="Start your free 30 days" intro="Sign up with your email, then add your gym's name. No card needed.">
      <LoginForm finish="Continue" />
      <p className="mt-6 text-sm text-body">
        Already use GymScribe? <Link href="/login" className={textLinkClass}>Sign in</Link>
      </p>
      <NeedHelp />
    </AuthPage>
  );
}
