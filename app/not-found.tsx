import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-neutral-600">We couldn&apos;t find that page or order. Check the code and try again.</p>
      <div className="mt-6 flex justify-center gap-3 text-sm">
        <Link href="/track" className="rounded-lg border border-neutral-300 px-4 py-2">Track an order</Link>
        <Link href="/" className="rounded-lg bg-neutral-900 px-4 py-2 text-white">Shop</Link>
      </div>
    </main>
  );
}
