"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, FormError } from "@/components/ui";
import { getBrowserSupabase } from "@/lib/supabase/browser";

const RESEND_AFTER = 60;

/** The one account that signs in with a password, for reviewers who can't get our emails. Unset turns it off. */
const TEST_EMAIL = process.env.NEXT_PUBLIC_TEST_LOGIN_EMAIL?.toLowerCase();

/**
 * Talks to Supabase from the browser on purpose. Sign-in limits are counted per
 * address, so sending these from the server would make all gyms share one limit.
 */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [askPassword, setAskPassword] = useState(false);
  const [wait, setWait] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const code = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sent) code.current?.focus();
  }, [sent]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(task: () => Promise<string | undefined>) {
    setPending(true);
    setError(undefined);
    try {
      setError(await task());
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const sendCode = (address: string) =>
    run(async () => {
      const { error } = await getBrowserSupabase().auth.signInWithOtp({ email: address });
      if (error) {
        return error.status === 429
          ? "Too many codes requested. Wait a few minutes and try again."
          : (error.status ?? 500) >= 500
            ? "The code email isn't being sent right now. Your email address is not the problem. Try again later or contact us below."
            : "Couldn't send the code. Check the email address and try again.";
      }
      setSent(true);
      setWait(RESEND_AFTER);
    });

  const verify = (token: string) =>
    run(async () => {
      const { error } = await getBrowserSupabase().auth.verifyOtp({ email, token, type: "email" });
      if (error) return "That code is wrong or has expired. Check it, or send a new one.";
      router.replace(next);
      router.refresh();
    });

  const checkPassword = (password: string) =>
    run(async () => {
      const { error } = await getBrowserSupabase().auth.signInWithPassword({ email, password });
      if (error) {
        return error.status === 429
          ? "Too many tries. Wait a few minutes and try again."
          : (error.status ?? 500) >= 500
            ? "Couldn't sign in right now. Try again later."
            : "That password is wrong. Check it and try again.";
      }
      router.replace(next);
      router.refresh();
    });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (sent) return void verify(String(form.get("code")).replace(/\D/g, ""));
    if (askPassword) return void checkPassword(String(form.get("password")));
    const address = String(form.get("email")).trim();
    setEmail(address);
    if (TEST_EMAIL && address.toLowerCase() === TEST_EMAIL) {
      setError(undefined);
      setAskPassword(true);
      return;
    }
    void sendCode(address);
  }

  return (
    <form onSubmit={submit} className="space-y-5" aria-busy={pending}>
      {sent ? (
        <>
          <p role="status" className="text-body">
            We sent a code to <strong className="break-all text-ink">{email}</strong>.
          </p>
          <Field
            key="code"
            ref={code}
            label="6-digit code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\s*(\d\s*){6}"
            title="The 6 digits from the email"
            className="num text-xl tracking-[0.3em]"
          />
        </>
      ) : askPassword ? (
        <>
          <p className="text-body">
            Signing in as <strong className="break-all text-ink">{email}</strong>.
          </p>
          <Field key="password" label="Password" name="password" type="password" autoComplete="current-password" autoFocus />
        </>
      ) : (
        <Field
          key="email"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={email}
          hint="We'll email you a code. No password needed."
        />
      )}
      <FormError>{error}</FormError>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (sent || askPassword ? "Checking…" : "Sending…") : sent || askPassword ? "Sign in" : "Send code"}
      </Button>
      {askPassword && (
        <button
          type="button"
          className="min-h-11 text-sm font-bold text-primary"
          onClick={() => { setAskPassword(false); setError(undefined); }}
        >
          Change email
        </button>
      )}
      {sent && (
        <div className="flex flex-wrap justify-between gap-x-4 text-sm">
          <button
            type="button"
            className="min-h-11 font-bold text-primary"
            onClick={() => { setSent(false); setError(undefined); }}
          >
            Change email
          </button>
          <button
            type="button"
            disabled={wait > 0 || pending}
            className="num min-h-11 font-bold text-primary disabled:font-normal disabled:text-muted"
            onClick={() => sendCode(email)}
          >
            {wait > 0 ? `Send again in ${wait}s` : "Send again"}
          </button>
        </div>
      )}
    </form>
  );
}
