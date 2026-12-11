import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { peso, num, fmtDate } from "@/lib/site";
import { upstreamConfigured } from "@/lib/upstream";
import StatusBadge from "@/components/StatusBadge";
import {
  setOrderStatus, saveOrderDetails, markPaidManually, refundToWallet, sendOrderToProvider,
} from "../../../actions";

const ERRORS: Record<string, string> = {
  unpaid: "This order isn't paid yet. Mark it paid first (or cancel it).",
  ref: "Enter a payment reference (e.g. GCash ref no.) to mark it paid.",
  BAD_AMOUNT: "Refund amount must be more than ₱0 and not exceed what's left to refund.",
  GUEST_ORDER: "Guest orders can't be refunded to a wallet — refund via GCash/PayMongo instead.",
  UNPAID: "This order was never paid.",
  refund: "Refund failed.",
};

const box = "rounded-xl border border-neutral-200 bg-white p-5";
const field = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm";

export default async function AdminOrder({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; msg?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error, msg } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: order }, { data: payments }] = await Promise.all([
    db().from("orders").select("*, packages(provider_service_id, refill_days), profiles!orders_user_id_fkey(id, email, full_name)").eq("id", id).maybeSingle(),
    db().from("payments").select("provider, provider_ref, amount, method, paid_at").eq("order_id", id).order("paid_at"),
  ]);
  if (!order) notFound();

  const pkg = order.packages as { provider_service_id: string | null; refill_days: number } | null;
  const owner = order.profiles as { id: string; email: string; full_name: string | null } | null;
  const refundable = order.amount - order.refunded_amount;
  const canSend = upstreamConfigured() && order.status === "paid" && !order.provider_order_id && !!pkg?.provider_service_id;
  const contactLink = order.contact.includes("@")
    ? `mailto:${order.contact}?subject=${encodeURIComponent(`Your order ${order.code}`)}`
    : `sms:${order.contact}`;

  return (
    <main className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <section className="space-y-6">
        <div>
          <Link href="/admin" className="text-sm text-neutral-500 hover:text-neutral-900">← Orders</Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold">{order.code}</h1>
            <StatusBadge status={order.status} />
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs">{owner ? "Customer" : "Guest"} · {order.paid_with ?? "unpaid"}</span>
          </div>
        </div>

        {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{ERRORS[error] ?? error}</p>}
        {msg && <p className="rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">{msg}</p>}

        {order.status === "paid" && (
          <div className={box}>
            <h2 className="text-sm font-semibold">Launch checklist</h2>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-neutral-700">
              <li>Open the link below and confirm it&apos;s public and correct.</li>
              {canSend ? (
                <li>Click <b>Send to provider</b> on the right (service <b className="font-mono">{pkg?.provider_service_id}</b>, qty <b>{num(order.qty)}</b>).</li>
              ) : (
                <>
                  <li>Place it on your provider panel{pkg?.provider_service_id ? <> with service <b className="font-mono">{pkg.provider_service_id}</b></> : ""} for <b>{num(order.qty)}</b>.</li>
                  <li>Paste the panel&apos;s order ID and set <b>In progress</b>.</li>
                </>
              )}
              <li>Status syncs automatically if the provider is connected; otherwise set <b>Completed</b> when delivered.</li>
            </ol>
          </div>
        )}

        <dl className={`${box} grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2`}>
          <div><dt className="text-neutral-500">Package</dt><dd>{num(order.qty)} {order.package_name}</dd></div>
          <div><dt className="text-neutral-500">Amount</dt><dd>{peso(order.amount)}{order.refunded_amount > 0 && <span className="text-emerald-700"> · {peso(order.refunded_amount)} refunded</span>}</dd></div>
          <div className="sm:col-span-2"><dt className="text-neutral-500">Target link</dt>
            <dd className="break-all"><a href={order.target_url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">{order.target_url}</a></dd></div>
          <div><dt className="text-neutral-500">Customer</dt><dd>
            {owner ? <Link href={`/admin/users/${owner.id}`} className="text-brand hover:underline">{owner.full_name || owner.email}</Link> : <a href={contactLink} className="hover:underline">{order.contact}</a>}
          </dd></div>
          <div><dt className="text-neutral-500">Payment method</dt><dd>{order.payment_method ?? "—"}</dd></div>
          <div><dt className="text-neutral-500">Created</dt><dd>{fmtDate(order.created_at)}</dd></div>
          <div><dt className="text-neutral-500">Paid</dt><dd>{fmtDate(order.paid_at)}</dd></div>
          <div><dt className="text-neutral-500">Completed</dt><dd>{fmtDate(order.completed_at)}</dd></div>
          <div><dt className="text-neutral-500">Refill</dt><dd>{pkg?.refill_days ? `${pkg.refill_days} days` : "None"}</dd></div>
          <div><dt className="text-neutral-500">Provider order</dt><dd className="font-mono">{order.provider_order_id ?? "—"}</dd></div>
          <div><dt className="text-neutral-500">Provider status</dt><dd>{order.provider_status ?? "—"}{order.last_synced_at && <span className="text-xs text-neutral-500"> · synced {fmtDate(order.last_synced_at)}</span>}</dd></div>
          {order.start_count != null && <div><dt className="text-neutral-500">Start count</dt><dd>{num(order.start_count)}</dd></div>}
          {order.remains != null && <div><dt className="text-neutral-500">Remains</dt><dd>{num(order.remains)}</dd></div>}
        </dl>

        <div className={box}>
          <h2 className="text-sm font-semibold">Payments</h2>
          {(payments ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-neutral-500">{order.paid_with === "wallet" ? "Paid from wallet (see customer's ledger)." : "None recorded."}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {payments!.map((p) => (
                <li key={`${p.provider}-${p.provider_ref}`} className="flex justify-between gap-4">
                  <span>{p.provider} · {p.method ?? "—"} · <span className="font-mono text-xs">{p.provider_ref}</span></span>
                  <span>{peso(p.amount)} · {fmtDate(p.paid_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={box}>
          <h2 className="text-sm font-semibold">Log</h2>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-neutral-700">{order.admin_note || "—"}</pre>
        </div>
      </section>

      <aside className="space-y-6">
        {canSend && (
          <form action={sendOrderToProvider} className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50 p-5">
            <input type="hidden" name="id" value={order.id} />
            <h2 className="text-sm font-semibold">Send to provider</h2>
            <p className="text-xs text-neutral-600">Places {num(order.qty)} on service {pkg?.provider_service_id} and moves the order to In progress.</p>
            <button className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white">Send to provider</button>
          </form>
        )}

        {order.status === "pending" && (
          <form action={markPaidManually} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="text-sm font-semibold">Mark paid manually</h2>
            <p className="text-xs text-neutral-600">Only if you received {peso(order.amount)} outside PayMongo.</p>
            <input type="hidden" name="id" value={order.id} />
            <select name="method" className={field}>
              <option value="gcash_direct">GCash (direct)</option>
              <option value="maya_direct">Maya (direct)</option>
              <option value="qrph_direct">QR Ph (direct)</option>
              <option value="bank_transfer">Bank transfer</option>
            </select>
            <input name="reference" required placeholder="Reference number" className={field} />
            <button className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white">Mark as paid</button>
          </form>
        )}

        {order.status !== "pending" && (
          <form action={setOrderStatus} className={`space-y-3 ${box}`}>
            <h2 className="text-sm font-semibold">Change status</h2>
            <input type="hidden" name="id" value={order.id} />
            <select name="status" defaultValue={order.status === "paid" ? "processing" : order.status} className={field}>
              <option value="processing">In progress</option>
              <option value="completed">Completed</option>
              <option value="partial">Partially delivered</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white">Update status</button>
          </form>
        )}

        {owner && order.status !== "pending" && refundable > 0 && (
          <form action={refundToWallet} className={`space-y-3 ${box}`}>
            <h2 className="text-sm font-semibold">Refund to wallet</h2>
            <p className="text-xs text-neutral-500">Up to {peso(refundable)} can still be refunded.</p>
            <input type="hidden" name="id" value={order.id} />
            <input name="amount" type="number" min={1} max={refundable} defaultValue={refundable} required className={field} />
            <select name="new_status" defaultValue="refunded" className={field}>
              <option value="refunded">…and mark Refunded</option>
              <option value="partial">…and mark Partially delivered</option>
              <option value="cancelled">…and mark Cancelled</option>
              <option value="">…keep current status</option>
            </select>
            <input name="note" placeholder="Reason (shown in the customer's wallet history)" className={field} />
            <button className="w-full rounded-lg border border-neutral-300 py-2 text-sm font-medium hover:border-neutral-900">Refund</button>
          </form>
        )}

        <form action={saveOrderDetails} className={`space-y-3 ${box}`}>
          <h2 className="text-sm font-semibold">Provider &amp; notes</h2>
          <input type="hidden" name="id" value={order.id} />
          <label className="block text-xs text-neutral-500">Provider order ID
            <input name="provider_order_id" defaultValue={order.provider_order_id ?? ""} className={`${field} mt-1 font-mono text-neutral-900`} />
          </label>
          <label className="block text-xs text-neutral-500">Add a note
            <textarea name="note" rows={3} className={`${field} mt-1 text-neutral-900`} />
          </label>
          <button className="w-full rounded-lg border border-neutral-300 py-2 text-sm font-medium hover:border-neutral-900">Save</button>
        </form>

        <Link href={`/order/${order.code}`} target="_blank" className="block text-center text-sm text-neutral-500 underline">
          View public tracking page
        </Link>
      </aside>
    </main>
  );
}
