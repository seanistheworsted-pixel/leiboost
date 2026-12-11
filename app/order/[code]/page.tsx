import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/supabase";
import { CODE_PATTERN, normalizeCode } from "@/lib/orderCode";
import { peso, num, SUPPORT_URL, SUPPORT_LABEL } from "@/lib/site";
import StatusBadge from "@/components/StatusBadge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Order status", robots: { index: false } };

const STEPS = ["pending", "paid", "processing", "completed"] as const;

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const { code: rawCode } = await params;
  const { paid } = await searchParams;
  const code = normalizeCode(decodeURIComponent(rawCode));
  if (!CODE_PATTERN.test(code)) notFound();

  // Public page: select ONLY non-personal fields. Never the contact.
  const { data: order } = await db()
    .from("orders")
    .select("code, package_name, qty, target_url, amount, status, created_at, paid_at")
    .eq("code", code)
    .maybeSingle();
  if (!order) notFound();

  const stepIndex = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const offTrack = stepIndex === -1;

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      {paid && order.status === "pending" && (
        <p className="mb-6 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">
          Thanks! We&apos;re confirming your payment — this page updates once it clears (usually within a minute). Refresh to check.
        </p>
      )}
      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        <p className="text-xs tracking-widest text-neutral-500">ORDER CODE</p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-wider">{order.code}</p>
        <p className="mt-1 text-xs text-neutral-500">Save this code — it&apos;s how you track your order.</p>

        <div className="mt-5"><StatusBadge status={order.status} /></div>

        {!offTrack && (
          <ol className="mt-6 grid grid-cols-4 gap-2 text-center text-[11px] text-neutral-500">
            {STEPS.map((s, i) => (
              <li key={s}>
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-brand" : "bg-neutral-200"}`} />
                <span className={`mt-2 block ${i <= stepIndex ? "text-neutral-900" : ""}`}>
                  {["Ordered", "Paid", "In progress", "Done"][i]}
                </span>
              </li>
            ))}
          </ol>
        )}

        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-neutral-500">Package</dt><dd className="text-right">{num(order.qty)} {order.package_name}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-500">Link</dt><dd className="truncate text-right">{order.target_url}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-500">Amount</dt><dd>{peso(order.amount)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-500">Ordered</dt><dd>{new Date(order.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</dd></div>
        </dl>

        {order.status === "pending" && !paid && (
          <p className="mt-6 text-sm text-neutral-500">Not paid yet. If you closed the payment page, place the order again from the package page.</p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        <Link href="/" className="rounded-lg border border-neutral-300 px-4 py-2 hover:border-neutral-900">Back to shop</Link>
        {SUPPORT_URL && (
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-neutral-300 px-4 py-2 hover:border-neutral-900">
            {SUPPORT_LABEL}
          </a>
        )}
      </div>
    </main>
  );
}
