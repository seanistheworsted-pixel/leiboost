import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { signUp } from "../auth-actions";
import AuthCard, { Alert, fieldClass, buttonClass } from "@/components/AuthCard";
import { getCustomer, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Create account" };

const ERRORS: Record<string, string> = {
  email: "Please enter a valid email address.",
  short: "Password must be at least 8 characters.",
  exists: "An account with this email already exists. Log in instead.",
  user_already_exists: "An account with this email already exists. Log in instead.",
  over_email_send_rate_limit: "Too many sign-ups right now — please try again in an hour.",
  weak_password: "That password is too weak. Use at least 8 characters with letters and numbers.",
  signup_disabled: "Sign-ups are currently turned off.",
  email_address_invalid: "That email address can't be used. Try another one.",
  setup: "Accounts aren't available yet — the site is still being set up.",
  failed: "Couldn't create the account. Please try again.",
};

export default async function Signup({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCustomer()) redirect(next);

  return (
    <AuthCard title="Create your account" subtitle="Top up once, order in one click, and track everything in one place.">
      <form action={signUp} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {sp.error && <Alert>{ERRORS[sp.error] ?? "Something went wrong."}</Alert>}
        <label className="block text-sm font-medium">Name
          <input name="full_name" autoComplete="name" className={fieldClass} />
        </label>
        <label className="block text-sm font-medium">Email
          <input name="email" type="email" required autoComplete="email" className={fieldClass} />
        </label>
        <label className="block text-sm font-medium">Password
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
          <span className="mt-1 block text-xs font-normal text-neutral-500">At least 8 characters.</span>
        </label>
        <label className="flex items-start gap-2 text-sm text-neutral-600">
          <input type="checkbox" required className="mt-1" />
          <span>I agree to the <Link href="/terms" className="underline" target="_blank">Terms</Link> and <Link href="/privacy" className="underline" target="_blank">Privacy Policy</Link>.</span>
        </label>
        <button className={buttonClass}>Create account</button>
      </form>
      <p className="mt-6 text-sm text-neutral-600">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="underline">Log in</Link>
      </p>
    </AuthCard>
  );
}
