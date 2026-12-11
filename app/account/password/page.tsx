import { updatePassword } from "../../auth-actions";
import { Alert, fieldClass } from "@/components/AuthCard";

export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="max-w-sm">
      <h1 className="text-2xl font-semibold tracking-tight">Change password</h1>
      <form action={updatePassword} className="mt-6 space-y-4">
        {error && <Alert>{error === "short" ? "Password must be at least 8 characters." : "Couldn't update your password. Try logging in again."}</Alert>}
        <label className="block text-sm font-medium">New password
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
        </label>
        <button className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700">Save password</button>
      </form>
    </main>
  );
}
