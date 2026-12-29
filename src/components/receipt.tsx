/* eslint-disable @next/next/no-img-element -- signed links change every hour */
import { formatDate, formatMoney } from "@/lib/format";
import type { GymProfile } from "@/lib/types";

export function Receipt({
  gym, logo, signature, number, date, member, phone, plan, period, amount, balance,
}: {
  gym: GymProfile;
  logo?: string | null;
  signature?: string | null;
  number: string;
  date: string;
  member: string;
  phone?: string;
  plan: string;
  period?: string;
  amount: number;
  balance?: number;
}) {
  const address = [gym.address, gym.city].filter(Boolean).join(", ");
  return (
    <article aria-label={`Receipt ${number}`} className="paper overflow-hidden rounded-card border-t-8 border-t-primary p-5 shadow-float [print-color-adjust:exact] sm:p-10 print:rounded-none print:border-t-4 print:p-0 print:shadow-none print:pt-8">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          {logo && <img src={logo} alt="" className="mb-4 max-h-16 max-w-48 object-contain" />}
          <p className="text-2xl font-bold break-words text-ink">{gym.gym_name}</p>
          {address && <p className="mt-1 max-w-sm text-sm">{address}</p>}
          <p className="num text-sm">{gym.phone}</p>
        </div>
        <dl className="num text-sm">
          <dt className="font-normal text-muted">Receipt</dt>
          <dd className="mb-2 font-bold text-ink">{number}</dd>
          <dt className="font-normal text-muted">Date</dt>
          <dd className="font-bold text-ink">{formatDate(date)}</dd>
        </dl>
      </header>

      <p className="mt-8 text-sm text-muted">Received from</p>
      <p className="font-bold text-ink">{member}</p>
      {phone && <p className="num text-sm">{phone}</p>}

      <table className="mt-8 w-full text-left text-sm">
        <thead className="border-b border-ink text-ink">
          <tr>
            <th scope="col" className="py-3 pr-4">Description</th>
            <th scope="col" className="py-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <td className="py-4 pr-4">
              <span className="font-bold text-ink">{plan}</span>
              {period && <span className="num mt-1 block text-muted">{period}</span>}
            </td>
            <td className="num py-4 text-right align-top">{formatMoney(amount)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr className="text-ink">
            <th scope="row" className="py-4 text-base">Paid</th>
            <td className="num py-4 text-right text-xl font-bold">{formatMoney(amount)}</td>
          </tr>
          {!!balance && balance > 0 && (
            <tr>
              <th scope="row" className="font-normal">Still due today</th>
              <td className="num text-right font-bold text-ink">{formatMoney(balance)}</td>
            </tr>
          )}
        </tfoot>
      </table>

      <footer className="mt-12 flex flex-wrap items-end justify-between gap-6 text-sm">
        <p className="max-w-sm">{gym.invoice_footer_note}</p>
        {signature && (
          <div className="text-center">
            <img src={signature} alt="Signature" className="mx-auto max-h-16 max-w-40 object-contain" />
            <p className="mt-2 border-t border-line-strong pt-2 text-muted">Authorized signature</p>
          </div>
        )}
      </footer>
    </article>
  );
}
