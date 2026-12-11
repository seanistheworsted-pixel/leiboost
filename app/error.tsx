"use client";

import Link from "next/link";

// Shown when a page fails on the server — most often because an environment
// variable (Supabase / PayMongo keys) is missing or wrong in Vercel.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-neutral-600">
        We couldn&apos;t load this page. Please try again in a moment.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-neutral-400">Ref: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-3 text-sm">
        <button onClick={reset} className="rounded-lg bg-neutral-900 px-4 py-2 text-white">Try again</button>
        <Link href="/" className="rounded-lg border border-neutral-300 px-4 py-2">Home</Link>
      </div>
    </main>
  );
}
