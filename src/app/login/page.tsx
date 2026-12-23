import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { LoginForm } from "@/components/login-form";
import { textLinkClass } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import { site } from "@/lib/site";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to GymScribe with a code sent to your email.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);

  return (
    <AuthPage title="Sign in to your gym" intro="Use the same email as in the GymScribe app.">
      <LoginForm next={next} />
      <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
        Need help?{" "}
        <a href={`https://wa.me/${site.supportWhatsApp}`} className={textLinkClass}>Message us on WhatsApp</a>{" "}
        or{" "}
        <a href={`mailto:${site.supportEmail}`} className={textLinkClass}>send an email</a>.
      </p>
    </AuthPage>
  );
}
