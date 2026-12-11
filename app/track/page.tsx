import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { CODE_PATTERN, normalizeCode } from "@/lib/orderCode";

export const metadata: Metadata = { title: "Track your order" };

async function lookup(formData: FormData) {
  "use server";
  const code = normalizeCode(String(formData.get("code") ?? ""));
  if (!CODE_PATTERN.test(code)) redirect("/track?invalid=1");
  redirect(`/order/${code}`);
}

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ invalid?: string }> }) {
  const { invalid } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Track your order</h1>
      <p className="mt-2 text-sm text-neutral-600">Enter the order code you got after checkout (e.g. LB-K7QM-3FA2).</p>
      <form action={lookup} className="mt-6 flex gap-2">
        <input
          name="code"
          required
          autoCapitalize="characters"
          placeholder="LB-XXXX-XXXX"
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 font-mono text-sm uppercase outline-none focus:border-neutral-900"
        />
        <button className="rounded-lg bg-neutral-900 px-5 text-sm font-medium text-white hover:bg-neutral-700">Check</button>
      </form>
      {invalid && <p className="mt-3 text-sm text-rose-600">That doesn&apos;t look like a valid order code.</p>}
    </main>
  );
}
