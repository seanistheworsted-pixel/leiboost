import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireCustomer } from "@/lib/auth";
import { CODE_PATTERN, normalizeCode } from "@/lib/orderCode";
import { peso, num, fmtDate } from "@/lib/site";
import { refillEligible, refillEndsAt } from "@/lib/refill";
import StatusBadge from "@/components/StatusBadge";
import { Alert } from "@/components/AuthCard";
import { requestRefill } from "../../actions";

const ERRORS: Record<string, string> = {
  refill: "This order isn't eligible for a refill.",
  "refill-open": "There's already an open refill request for this order.",
  failed: "Something went wrong. Please try again.",
};

export default async function MyOrder({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ placed?: string; error?: string }>;
}) {
  const { code: raw } = await params;
  const sp = await searchParams;
  const code = normalizeCode(decodeURIComponent(raw));
  if (!CODE_PATTERN.test(code)) notFound();
  const c = await requireCustomer(`/account/orders/${code}`);

  const { data: o } = await db()
    .from("orders")
    .select("id, code, package_name, qty, target_url, amount, status, created_at, paid_at, completed_at, refunded_amount, start_count, remains, packages(refill_days, delivery_note)")
    .eq("code", code)
    .eq("user_id", c.id)
    .maybeSingle();
  if (!o) notFound();

  const pkg = o.packages as unknown as { refill_days: number; delivery_note: string } | null;
  const refillDays = pkg?.refill_days ?? 0;
  const canRefill = refillEligible(o.status, o.completed_at, refillDays);
  const ends = refillEndsAt(o.completed_at, refillDays);

  const { data: tickets } = await db()
    .from("tickets").select("id, number, subject, status").eq("order_id", o.id).order("created_at", { ascending: false });

  return (
    <main className="max-w-2xl space-y-6">
      <Link href="/account/orders" className="text-sm text-neutral-500 hover:text-neutral-900">← Orders</Link>
      {sp.placed && <Alert tone="success">Order placed and paid from your wallet. We&apos;ll start it shortly.</Alert>}
      {sp.error && <Alert>{ERRORS[sp.error] ?? ERRORS.failed}</Alert>}

      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xl font-semibold">{o.code}</p>
          <StatusBadge status={o.status} />
        </div>
        <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-neutral-500">Service</dt><dd>{num(o.qty)} {o.package_name}</dd></div>
          <div><dt className="text-neutral-500">Amount</dt><dd>{peso(o.amount)}{o.refunded_amount > 0 && <span className="text-emerald-700"> · {peso(o.refunded_amount)} refunded to wallet</span>}</dd></div>
          <div className="sm:col-span-2"><dt className="text-neutral-500">Link</dt><dd className="break-all">{o.target_url}</dd></div>
          <div><dt className="text-neutral-500">Ordered</dt><dd>{fmtDate(o.created_at)}</dd></div>
          <div><dt className="text-neutral-500">Completed</dt><dd>{fmtDate(o.completed_at)}</dd></div>
          {o.start_count != null && <div><dt className="text-neutral-500">Start count</dt><dd>{num(o.start_count)}</dd></div>}
          {o.remains != null && o.status !== "completed" && <div><dt className="text-neutral-500">Remaining</dt><dd>{num(o.remains)}</dd></div>}
          <div><dt className="text-neutral-500">Refill</dt><dd>{refillDays > 0 ? `${refillDays} days${ends ? ` (until ${fmtDate(ends.toISOString())})` : " after completion"}` : "Not included"}</dd></div>
        </dl>
      </div>

      {canRefill && (
        <form action={requestRefill} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-6">
          <h2 className="font-semibold">Request a refill</h2>
          <p className="text-sm text-neutral-600">If your count dropped, tell us roughly how much and we&apos;ll top it back up.</p>
          <input type="hidden" name="code" value={o.code} />
          <textarea name="note" rows={3} placeholder="e.g. Dropped about 120 followers since yesterday"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900" />
          <button className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700">Request refill</button>
        </form>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        <h2 className="font-semibold">Need help with this order?</h2>
        {(tickets ?? []).length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {tickets!.map((t) => (
              <li key={t.id}><Link href={`/account/tickets/${t.id}`} className="underline">#{t.number} {t.subject}</Link> <span className="text-neutral-500">· {t.status}</span></li>
            ))}
          </ul>
        )}
        <Link href={`/account/tickets/new?order=${o.code}`} className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Open a support ticket →</Link>
      </div>
    </main>
  );
}
