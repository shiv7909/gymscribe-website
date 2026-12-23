"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/toast";
import { Button, FormError } from "@/components/ui";
import { checkPayment, startPayment, type PaymentResult } from "@/lib/actions/billing";

type Checkout = { open: () => void };
declare global {
  interface Window {
    Razorpay?: new (options: object) => Checkout;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Razorpay's script is loaded only when someone chooses to pay. */
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject();
    };
    document.head.append(script);
  });
}

/** Tries a few times, because a bank can take a moment to tell Razorpay. */
async function check(orderId: string, tries: number): Promise<PaymentResult> {
  let result: PaymentResult = "waiting";
  for (let i = 0; i < tries; i++) {
    if (i) await wait(2000);
    result = await checkPayment(orderId).catch(() => "waiting" as const);
    if (result !== "waiting") break;
  }
  return result;
}

export function PayButton({ planId, planName, price }: { planId: string; planName: string; price: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string>();
  const [message, setMessage] = useState<string>();

  async function finish(orderId: string, paidInWindow: boolean) {
    setBusy("Checking…");
    const result = await check(orderId, paidInWindow ? 5 : 1);
    setBusy(undefined);
    if (result === "paid") {
      toast(`Paid. ${planName} added to your plan.`);
      router.refresh();
    } else if (paidInWindow) {
      setMessage(
        "Razorpay hasn't confirmed your payment yet. Don't pay again. Your plan updates by itself once it does. If it hasn't changed in an hour, ask us on WhatsApp.",
      );
    }
  }

  async function pay() {
    setMessage(undefined);
    setBusy("Opening…");
    try {
      const order = await startPayment(planId);
      if ("error" in order) {
        setBusy(undefined);
        return setMessage(order.error);
      }
      await loadRazorpay();
      let done = false;
      new window.Razorpay!({
        key: order.key,
        order_id: order.order_id,
        amount: order.amount,
        currency: "INR",
        name: "GymScribe",
        description: `GymScribe for ${order.plan_name.toLowerCase()}`,
        prefill: { email: order.email, contact: order.phone ? `+91${order.phone}` : "" },
        theme: { color: "#1c69d4" },
        handler: () => {
          done = true;
          void finish(order.order_id, true);
        },
        // Closing the window can still follow a payment made in a UPI app, so look once.
        modal: { ondismiss: () => void (done || finish(order.order_id, false)) },
      }).open();
      setBusy("Waiting…");
    } catch {
      setBusy(undefined);
      setMessage("Couldn't open the payment window. You haven't been charged. Check your connection and try again.");
    }
  }

  return (
    <>
      <Button onClick={pay} disabled={!!busy} className="num" aria-label={busy ? undefined : `Pay ${price} for ${planName}`}>
        {busy ?? `Pay ${price}`}
      </Button>
      {message && <div className="w-full"><FormError>{message}</FormError></div>}
    </>
  );
}
