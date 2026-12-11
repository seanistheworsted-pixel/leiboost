import type { Metadata } from "next";
import { requestPasswordReset } from "../auth-actions";
import AuthCard, { Alert, fieldClass, buttonClass } from "@/components/AuthCard";

export const metadata: Metadata = { title: "Reset password" };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <AuthCard title="Reset your password" subtitle="We'll email you a link to set a new password.">
      {sent ? (
        <Alert tone="success">If that email has an account, a reset link is on its way. Check your inbox (and spam).</Alert>
      ) : (
        <form action={requestPasswordReset} className="space-y-4">
          <label className="block text-sm font-medium">Email
            <input name="email" type="email" required autoComplete="email" className={fieldClass} />
          </label>
          <button className={buttonClass}>Send reset link</button>
        </form>
      )}
    </AuthCard>
  );
}
