import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { signIn } from "../auth-actions";
import AuthCard, { Alert, fieldClass, buttonClass } from "@/components/AuthCard";
import { getCustomer, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  invalid: "Wrong email or password.",
  unconfirmed: "Please confirm your email first — check your inbox for the link.",
  setup: "Accounts aren't available yet — the site is still being set up.",
  link: "That link has expired or was already used. Log in, or request a new one.",
};

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCustomer()) redirect(next);

  return (
    <AuthCard title="Log in" subtitle="Access your wallet, orders and support tickets.">
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {sp.notice === "check-email" && <Alert tone="info">Account created! Check your email for a confirmation link, then log in.</Alert>}
        {sp.error && <Alert>{ERRORS[sp.error] ?? "Something went wrong."}</Alert>}
        <label className="block text-sm font-medium">Email
          <input name="email" type="email" required autoComplete="email" className={fieldClass} />
        </label>
        <label className="block text-sm font-medium">Password
          <input name="password" type="password" required autoComplete="current-password" className={fieldClass} />
        </label>
        <button className={buttonClass}>Log in</button>
      </form>
      <div className="mt-6 flex justify-between text-sm text-neutral-600">
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="underline">Create an account</Link>
        <Link href="/forgot-password" className="underline">Forgot password?</Link>
      </div>
    </AuthCard>
  );
}
