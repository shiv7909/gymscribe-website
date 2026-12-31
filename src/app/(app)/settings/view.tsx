"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { useData } from "@/components/app-data";
import { Dialog } from "@/components/dialog";
import { Waiting } from "@/components/loading";
import { ShallowLink } from "@/components/shallow-link";
import { SignOutButton } from "@/components/sign-out";
import { ThemeChoice } from "@/components/theme-choice";
import { Card, Field, PageHeader, textLinkClass } from "@/components/ui";
import { deleteAccount, updateGym } from "@/lib/actions/gym";
import { site } from "@/lib/site";

const links = [
  ["/plans", "Plans", "What members can buy"],
  ["/training", "Personal training", "Weekly workouts for each member"],
  ["/settings/invoice", "Receipts", "Logo, signature and footer"],
  ["/website", "Your website", "For gyms on the 12-month GymScribe plan"],
  ["/settings/billing", "GymScribe plan", "Your own subscription"],
];

export function SettingsView() {
  const dialog = useSearchParams().get("dialog");
  const profile = useData("profile");
  if (!profile.data) return <><PageHeader title="Settings" /><Waiting on={[profile]} /></>;
  const gym = profile.data;

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Gym profile">
          <ActionForm action={updateGym} submitLabel="Save changes">
            <Field label="Gym name" name="gym_name" autoComplete="organization" defaultValue={gym.gym_name} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Owner's name" name="owner_name" autoComplete="name" defaultValue={gym.owner_name} />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel-national" defaultValue={gym.phone} />
            </div>
            <Field label="Address" name="address" autoComplete="street-address" optional defaultValue={gym.address ?? ""} />
          </ActionForm>
        </Card>

        <div className="space-y-4">
          <nav aria-label="More settings" className="overflow-hidden rounded-card border border-line bg-panel">
            <ul className="divide-y divide-line">
              {links.map(([href, title, note]) => (
                <li key={href}>
                  <Link href={href} className="flex min-h-18 items-center justify-between gap-4 px-5 py-3 hover:bg-surface">
                    <span>
                      <span className="block font-bold text-ink">{title}</span>
                      <span className="text-sm text-muted">{note}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <Card title="Appearance"><ThemeChoice /></Card>

          <Card title="Help">
            <p className="text-sm">
              <a className={textLinkClass} href={`https://wa.me/${site.supportWhatsApp}`}>Message us on WhatsApp</a> or{" "}
              <a className={textLinkClass} href={`mailto:${site.supportEmail}`}>send an email</a>.
            </p>
          </Card>

          <Card title="Account">
            <p className="mb-4 text-sm break-all text-muted">{gym.email}</p>
            <div className="flex flex-wrap items-center gap-3">
              <SignOutButton />
              <ShallowLink href="/settings?dialog=delete" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-bad-active underline-offset-4 hover:underline">
                Delete account
              </ShallowLink>
            </div>
          </Card>
        </div>
      </div>

      {dialog === "delete" && (
        <Dialog title="Delete your account?" closeHref="/settings">
          <p>This permanently deletes, in the app and here:</p>
          <ul className="my-4 list-disc space-y-1 pl-5">
            <li>your gym profile and settings</li>
            <li>all members, with their photos</li>
            <li>all plans, memberships and payment history</li>
          </ul>
          <p className="mb-6 font-bold text-ink">This can&apos;t be undone.</p>
          <ActionForm
            action={deleteAccount} submitLabel="Delete everything" pendingLabel="Deleting…" variant="danger"
            cancelLabel="Keep my account"
          >
            <Field label={`Type “${gym.gym_name.trim()}” to confirm`} name="confirm" autoComplete="off" />
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
