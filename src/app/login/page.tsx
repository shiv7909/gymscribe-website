import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth-page";
import { LoginForm } from "@/components/login-form";
import { NeedHelp } from "@/components/need-help";
import { textLinkClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to GymScribe with a code sent to your email.",
  alternates: { canonical: "/login" },
};

/** The same for everyone, so it opens at once. src/proxy.ts sends people who are signed in to their gym. */
export default function LoginPage() {
  return (
    <AuthPage title="Sign in to your gym" intro="Use the same email as in the GymScribe app.">
      <LoginForm />
      <p className="mt-6 text-sm text-body">
        New to GymScribe? <Link href="/start" className={textLinkClass}>Start free for 30 days</Link>
      </p>
      <NeedHelp />
    </AuthPage>
  );
}
