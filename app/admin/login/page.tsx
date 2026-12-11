import type { Metadata } from "next";
import { login } from "../actions";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm px-5 py-24">
      <h1 className="text-xl font-semibold">Admin</h1>
      <form action={login} className="mt-6 space-y-3">
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Password"
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-900"
        />
        {error && <p className="text-sm text-rose-600">Wrong password.</p>}
        <button className="w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white">Sign in</button>
      </form>
    </main>
  );
}
