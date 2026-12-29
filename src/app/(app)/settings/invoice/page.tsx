import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { BrandingUpload } from "@/components/branding-upload";
import { Receipt } from "@/components/receipt";
import { Card, Field, PageHeader, TextArea } from "@/components/ui";
import { updateInvoice } from "@/lib/actions/gym";
import { signUrl } from "@/lib/data/files";
import { getGymProfile } from "@/lib/data/gym";

export const metadata: Metadata = { title: "Receipts" };

export default async function InvoiceSettingsPage() {
  const gym = await getGymProfile();
  const [logo, signature] = await Promise.all([signUrl(gym.logo_primary_url), signUrl(gym.signature_url)]);

  return (
    <>
      <PageHeader title="Receipts" back={{ href: "/settings", label: "Settings" }} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card title="Details">
            <ActionForm action={updateInvoice} submitLabel="Save changes">
              <Field label="Address" name="address" autoComplete="street-address" optional defaultValue={gym.address ?? ""} />
              <Field label="City" name="city" autoComplete="address-level2" optional defaultValue={gym.city ?? ""} />
              <TextArea label="Footer note" name="invoice_footer_note" optional placeholder="Thank you for choosing our gym." defaultValue={gym.invoice_footer_note ?? ""} />
            </ActionForm>
          </Card>
          <Card title="Images">
            <div className="grid gap-6 sm:grid-cols-2">
              <BrandingUpload kind="logo" title="Logo" hint="JPG, PNG or WebP. A see-through background looks best." src={logo} gymId={gym.id} />
              <BrandingUpload kind="signature" title="Signature" hint="JPG, PNG or WebP, on a white or see-through background." src={signature} gymId={gym.id} />
            </div>
          </Card>
        </div>
        <section aria-labelledby="preview-title">
          <h2 id="preview-title" className="mb-3 text-lg">Example receipt</h2>
          <Receipt
            gym={gym} logo={logo} signature={signature} number="R-EXAMPLE" date={new Date().toISOString()}
            member="Member name" plan="Monthly" amount={1500}
          />
        </section>
      </div>
    </>
  );
}
