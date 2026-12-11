import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { peso, fmtDate, LEDGER_LABEL } from "@/lib/site";
import OrderTable, { type OrderListRow } from "@/components/OrderTable";
import { adjustUserBalance, setUserBlocked, creditTopupManually } from "../../../actions";

const ERRORS: Record<string, string> = {
  invalid: "Enter an amount above ₱0 and a reason.",
  funds: "That debit would take the balance below ₱0.",
  ref: "Enter the payment reference to credit a top-up manually.",
};
const box = "rounded-xl border border-neutral-200 bg-white p-5";
const field = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm";

export default async function AdminUser({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: u }, { data: b }, { data: entries }, { data: orders }, { data: topups }, { data: tickets }] = await Promise.all([
    db().from("profiles").select("id, email, full_name, is_blocked, created_at").eq("id", id).maybeSingle(),
    db().from("wallet_balances").select("balance").eq("user_id", id).maybeSingle(),
    db().from("wallet_entries").select("id, amount, kind, note, created_by, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(100),
    db().from("orders").select("id, code, package_name, qty, target_url, amount, status, created_at, refunded_amount").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
    db().from("topups").select("id, code, amount, status, payment_method, created_at, admin_note").eq("user_id", id).order("created_at", { ascending: false }).limit(30),
    db().from("tickets").select("id, number, subject, status").eq("user_id", id).order("updated_at", { ascending: false }).limit(20),
  ]);
  if (!u) notFound();

  return (
    <main className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="min-w-0 space-y-6">
        <div>
          <Link href="/admin/users" className="text-sm text-neutral-500 hover:text-neutral-900">← Customers</Link>
          <h1 className="mt-2 text-xl font-semibold">{u.full_name || u.email}</h1>
          <p className="text-sm text-neutral-500">{u.email} · joined {fmtDate(u.created_at)}</p>
        </div>
        {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{ERRORS[error] ?? error}</p>}

        <div>
          <h2 className="mb-2 text-sm font-semibold">Orders</h2>
          <OrderTable orders={(orders ?? []) as OrderListRow[]} hrefBase="/admin/orders" />
        </div>

        <div className={box}>
          <h2 className="text-sm font-semibold">Wallet ledger</h2>
          <table className="mt-3 w-full text-left text-sm">
            <tbody>
              {(entries ?? []).map((e) => (
                <tr key={e.id} className="border-b border-neutral-100 last:border-0">
                  <td className="whitespace-nowrap py-2 pr-3 text-neutral-500">{fmtDate(e.created_at)}</td>
                  <td className="py-2 pr-3">{LEDGER_LABEL[e.kind]}</td>
                  <td className="py-2 pr-3 text-neutral-600">{e.note} <span className="text-xs text-neutral-400">({e.created_by})</span></td>
                  <td className={`whitespace-nowrap py-2 text-right font-medium ${e.amount > 0 ? "text-emerald-700" : ""}`}>{e.amount > 0 ? "+" : "−"}{peso(Math.abs(e.amount))}</td>
                </tr>
              ))}
              {(entries ?? []).length === 0 && <tr><td className="py-2 text-neutral-500">No entries.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className={box}>
          <h2 className="text-sm font-semibold">Top-ups</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {(topups ?? []).map((t) => (
              <li key={t.id} className="border-b border-neutral-100 pb-3 last:border-0">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-mono">{t.code}</span>
                  <span>{peso(t.amount)} · <b>{t.status}</b>{t.payment_method && ` · ${t.payment_method}`} · {fmtDate(t.created_at)}</span>
                </div>
                {t.admin_note && <p className="mt-1 text-xs text-rose-700">{t.admin_note}</p>}
                {t.status === "pending" && (
                  <form action={creditTopupManually} className="mt-2 flex gap-2">
                    <input type="hidden" name="topup_id" value={t.id} />
                    <input type="hidden" name="user_id" value={u.id} />
                    <input name="reference" placeholder="Payment ref (if paid outside PayMongo)" className={`${field} py-1.5`} />
                    <button className="whitespace-nowrap rounded-lg border border-neutral-300 px-3 text-xs">Credit</button>
                  </form>
                )}
              </li>
            ))}
            {(topups ?? []).length === 0 && <li className="text-neutral-500">No top-ups.</li>}
          </ul>
        </div>
      </section>

      <aside className="space-y-6">
        <div className={box}>
          <p className="text-xs text-neutral-500">Balance</p>
          <p className="mt-1 text-3xl font-semibold">{peso(b?.balance ?? 0)}</p>
        </div>

        <form action={adjustUserBalance} className={`space-y-3 ${box}`}>
          <h2 className="text-sm font-semibold">Adjust balance</h2>
          <input type="hidden" name="user_id" value={u.id} />
          <select name="direction" className={field}>
            <option value="credit">Credit (+)</option>
            <option value="debit">Debit (−)</option>
          </select>
          <input name="amount" type="number" min={1} required placeholder="Amount ₱" className={field} />
          <input name="note" required placeholder="Reason, e.g. GCash ref 1234 / goodwill" className={field} />
          <button className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white">Apply</button>
          <p className="text-xs text-neutral-500">Shown in the customer&apos;s wallet history.</p>
        </form>

        <form action={setUserBlocked} className={box}>
          <input type="hidden" name="user_id" value={u.id} />
          <input type="hidden" name="blocked" value={u.is_blocked ? "0" : "1"} />
          <p className="text-sm">{u.is_blocked ? "This account is on hold: it can't place orders or top up." : "Put the account on hold to stop orders and top-ups."}</p>
          <button className="mt-3 w-full rounded-lg border border-neutral-300 py-2 text-sm hover:border-neutral-900">{u.is_blocked ? "Remove hold" : "Put on hold"}</button>
        </form>

        <div className={box}>
          <h2 className="text-sm font-semibold">Tickets</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {(tickets ?? []).map((t) => (
              <li key={t.id}><Link href={`/admin/tickets/${t.id}`} className="text-brand hover:underline">#{t.number} {t.subject}</Link> <span className="text-neutral-500">· {t.status}</span></li>
            ))}
            {(tickets ?? []).length === 0 && <li className="text-neutral-500">None.</li>}
          </ul>
        </div>
      </aside>
    </main>
  );
}
