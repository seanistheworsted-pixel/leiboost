import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireCustomer, getBalance, safeNext } from "@/lib/auth";
import { peso, num, fmtDate, MIN_TOPUP, MAX_TOPUP, TOPUP_PRESETS, LEDGER_LABEL } from "@/lib/site";
import { createTopup } from "../actions";
import { Alert } from "@/components/AuthCard";
import { TOPUP_PATTERN } from "@/lib/orderCode";
import AmountPicker from "@/components/AmountPicker";

const ERRORS: Record<string, string> = {
  amount: `Enter an amount from ₱${num(MIN_TOPUP)} to ₱${num(MAX_TOPUP)}.`,
  failed: "Couldn't start the top-up. Please try again.",
  payment: "Payment is unavailable right now. Please try again in a few minutes.",
  blocked: "Your account is on hold. Please contact support.",
};

export default async function Funds({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; topup?: string; next?: string; amount?: string }>;
}) {
  const sp = await searchParams;
  const c = await requireCustomer("/account/funds");
  const next = safeNext(sp.next, "/account/funds");
  const suggested = Math.max(MIN_TOPUP, Math.min(MAX_TOPUP, Math.ceil(Number(sp.amount) || 0)));

  const [balance, { data: entries }, { data: justPaid }] = await Promise.all([
    getBalance(c.id),
    db().from("wallet_entries").select("id, amount, kind, note, created_at").eq("user_id", c.id)
      .order("created_at", { ascending: false }).limit(50),
    sp.topup && TOPUP_PATTERN.test(sp.topup)
      ? db().from("topups").select("code, amount, status").eq("code", sp.topup).eq("user_id", c.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <main className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add funds</h1>
        <p className="mt-1 text-sm text-neutral-600">Current balance: <b className="text-neutral-900">{peso(balance)}</b></p>
      </div>

      {justPaid && justPaid.status === "paid" && (
        <Alert tone="success">
          {peso(justPaid.amount)} added to your wallet.{" "}
          {next !== "/account/funds" && <Link href={next} className="font-medium underline">Continue your order →</Link>}
        </Alert>
      )}
      {justPaid && justPaid.status === "pending" && (
        <Alert tone="info">
          We&apos;re confirming your {peso(justPaid.amount)} payment — usually under a minute. <Link href={`/account/funds?topup=${justPaid.code}&next=${encodeURIComponent(next)}`} className="underline">Refresh</Link>
        </Alert>
      )}
      {sp.error && <Alert>{ERRORS[sp.error] ?? "Something went wrong."}</Alert>}

      <form action={createTopup} className="rounded-2xl border border-neutral-200 bg-white p-6">
        <input type="hidden" name="next" value={next} />
        <AmountPicker presets={TOPUP_PRESETS} min={MIN_TOPUP} max={MAX_TOPUP} initial={sp.amount ? suggested : undefined} />
        <button className="mt-5 rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-neutral-700">
          Continue to payment
        </button>
        <p className="mt-3 text-xs text-neutral-500">GCash · Maya · QR Ph · Card — secured by PayMongo. Wallet funds are used only for orders on this site.</p>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Wallet history</h2>
        {(entries ?? []).length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">No transactions yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs text-neutral-500">
                <tr><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 font-medium">Details</th><th className="px-4 py-3 text-right font-medium">Amount</th></tr>
              </thead>
              <tbody>
                {entries!.map((e) => (
                  <tr key={e.id} className="border-b border-neutral-100 last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{fmtDate(e.created_at)}</td>
                    <td className="px-4 py-3">{LEDGER_LABEL[e.kind] ?? e.kind}</td>
                    <td className="px-4 py-3 text-neutral-600">{e.note}</td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right font-medium ${e.amount > 0 ? "text-emerald-700" : ""}`}>
                      {e.amount > 0 ? "+" : "−"}{peso(Math.abs(e.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
