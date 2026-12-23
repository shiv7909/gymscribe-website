import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuthPage } from "@/components/auth-page";
import { Field } from "@/components/ui";
import { createGym, signOut } from "@/lib/actions/gym";
import { getGymStatus } from "@/lib/data/gym";

export const metadata: Metadata = { title: "Set up your gym", robots: { index: false } };

export default async function OnboardingPage() {
  if ((await getGymStatus()).has_profile) redirect("/dashboard");

  return (
    <AuthPage title="Set up your gym" intro="This appears on your receipts and reminders. You can change it later.">
      <ActionForm action={createGym} submitLabel="Get started">
        <Field label="Gym name" name="gym_name" autoComplete="organization" />
        <Field label="Your name" name="owner_name" autoComplete="name" />
        <Field label="Mobile number" name="phone" type="tel" autoComplete="tel-national" inputMode="tel" />
        <Field label="Address" name="address" autoComplete="street-address" optional />
      </ActionForm>
      <form action={signOut} className="mt-6">
        <button className="min-h-11 text-sm font-bold text-primary">Use a different email</button>
      </form>
    </AuthPage>
  );
}
