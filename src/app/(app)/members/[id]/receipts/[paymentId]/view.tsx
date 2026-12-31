"use client";

import { notFound, useParams } from "next/navigation";
import { useEffect } from "react";
import { useData, useMember, usePhotos } from "@/components/app-data";
import { Waiting } from "@/components/loading";
import { PrintButton } from "@/components/print-button";
import { Receipt } from "@/components/receipt";
import { buttonClass, PageHeader } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";

const receiptNumber = (paymentId: string) => `R-${paymentId.slice(0, 8).toUpperCase()}`;

export function ReceiptView() {
  const { id, paymentId } = useParams<{ id: string; paymentId: string }>();
  const [profile, found] = [useData("profile"), useMember(id)];
  const [gym, details] = [profile.data, found.data];
  const images = usePhotos([gym?.logo_primary_url, gym?.signature_url]);
  const number = receiptNumber(paymentId);
  const name = details?.member.name;

  // The title is also the file name the browser suggests for the PDF.
  useEffect(() => {
    if (name) document.title = `Receipt ${number} ${name}`;
  }, [name, number]);

  if (details === null) notFound();
  if (!gym || !details) return <Waiting on={[profile, found]} />;
  const { member, payments, subscriptions } = details;
  const payment = payments.find((p) => p.id === paymentId);
  if (!payment) notFound();
  const subscription = subscriptions.find((s) => s.id === payment.subscription_id);
  const [logo, signature] = [gym.logo_primary_url, gym.signature_url].map((url) => images.get(url ?? ""));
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
