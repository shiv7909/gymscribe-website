import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Receipt } from "@/components/receipt";
import { buttonClass, PageHeader } from "@/components/ui";
import { signUrl } from "@/lib/data/files";
import { getGymProfile } from "@/lib/data/gym";
import { getMember } from "@/lib/data/members";
import { formatDate, formatMoney } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";

type Props = PageProps<"/members/[id]/receipts/[paymentId]">;

const receiptNumber = (paymentId: string) => `R-${paymentId.slice(0, 8).toUpperCase()}`;

/** The title is also the file name the browser suggests for the PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, paymentId } = await params;
  return { title: `Receipt ${receiptNumber(paymentId)} ${(await getMember(id)).member.name}` };
}

export default async function ReceiptPage({ params }: Props) {
  const { id, paymentId } = await params;
  const [gym, { member, payments, subscriptions }] = await Promise.all([getGymProfile(), getMember(id)]);
  const payment = payments.find((p) => p.id === paymentId);
  if (!payment) notFound();
  const subscription = subscriptions.find((s) => s.id === payment.subscription_id);
  const [logo, signature] = await Promise.all([signUrl(gym.logo_primary_url), signUrl(gym.signature_url)]);
  const number = receiptNumber(payment.id);
  const plan = subscription?.plan_name ?? "Membership";
  const share = whatsappLink(
    member.phone,
    `Hello ${member.name}, ${gym.gym_name} has received ${formatMoney(payment.amount_paid)} for ${subscription?.kind === "extra_days" ? "extra days" : `your ${plan} membership`} on ${formatDate(payment.payment_date)}. Receipt: ${number}.${
      subscription && subscription.kind !== "extra_days" ? ` Your plan runs until ${formatDate(subscription.expiry_date)}.` : ""
    }`,
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="print:hidden">
        <PageHeader title="Receipt" back={{ href: `/members/${id}`, label: member.name }}>
          {share && (
            <a href={share} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
              Send on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          <PrintButton />
        </PageHeader>
      </div>
      <Receipt
        gym={gym} logo={logo} signature={signature} number={number} date={payment.payment_date}
        member={member.name} phone={member.phone} plan={plan} amount={payment.amount_paid}
        balance={subscription?.pending_amount}
        period={subscription && `${formatDate(subscription.start_date)} to ${formatDate(subscription.expiry_date)}`}
      />
    </div>
  );
}
