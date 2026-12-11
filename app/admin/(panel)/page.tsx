import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { peso, num, ORDER_STATUSES, STATUS_LABEL } from "@/lib/site";
import StatusBadge from "@/components/StatusBadge";
import { syncNow } from "../actions";
import { upstreamConfigured, upstreamBalance } from "@/lib/upstream";

const PAGE_SIZE = 50;

type OrderRow = {
  id: string; code: string; package_name: string; qty: number; target_url: string;
  contact: string; amount: number; status: string; created_at: string; admin_note: string | null;
};

export default async function AdminOrders({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; msg?: string }>;
}) {
  await requireAdmin();
  const { status = "paid", q = "", page = "1", msg } = await searchParams;
  const pageNum = Math.max(1, Number(page) || 1);

  let query = db()
    .from("orders")
    .select("id, code, package_name, qty, target_url, contact, amount, status, created_at, admin_note", { count: "exact" })
    .order("created_at", { ascending: status === "paid" }) // oldest paid first = work queue
    .range((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE - 1);

  if (status !== "all") query = query.eq("status", status);
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`code.ilike.%${term}%,contact.ilike.%${term}%,target_url.ilike.%${term}%`);

  const { data, count } = await query;
  const orders = (data ?? []) as OrderRow[];

  // Small dashboard numbers
  const phDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date()); // YYYY-MM-DD
  const sinceUtc = new Date(`${phDate}T00:00:00+08:00`).toISOString();
  const [{ count: toDo }, { count: inProgress }, { data: todayPaid }, bal] = await Promise.all([
    db().from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    db().from("orders").select("id", { count: "exact", head: true }).eq("status", "processing"),
    db().from("payments").select("amount").gte("paid_at", sinceUtc),
    upstreamConfigured() ? upstreamBalance() : Promise.resolve(null),
  ]);
  const providerBalance = !bal ? "Not connected" : bal.error ? "Error" : `${bal.currency ?? ""} ${bal.balance ?? "?"}`.trim();
  const todayRevenue = (todayPaid ?? []).reduce((s, p: { amount: number }) => s + p.amount, 0);

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const qs = (over: Record<string, string>) =>
    "?" + new URLSearchParams({ status, q, page: "1", ...over }).toString();

  return (
    <main>
      {msg && <p className="mb-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">{msg}</p>}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Paid, waiting to launch</p>
          <p className="mt-1 text-2xl font-semibold">{toDo ?? 0}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Collected today (PayMongo + manual)</p>
          <p className="mt-1 text-2xl font-semibold">{peso(todayRevenue)}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">With provider (in progress)</p>
          <p className="mt-1 text-2xl font-semibold">{inProgress ?? 0}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Provider balance</p>
          <p className="mt-1 text-2xl font-semibold">{providerBalance}</p>
          <form action={syncNow}><button className="mt-1 text-xs text-brand underline">Sync provider statuses now</button></form>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {["paid", "processing", "pending", "completed", "all", ...ORDER_STATUSES.filter((s) => !["paid", "processing", "pending", "completed"].includes(s))].map((s) => (
          <Link key={s} href={qs({ status: s })}
                className={`rounded-full px-3 py-1 text-xs ring-1 ring-inset ${s === status ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white ring-neutral-300 hover:ring-neutral-900"}`}>
            {s === "all" ? "All" : STATUS_LABEL[s]}
          </Link>
        ))}
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="Code, contact or link"
                 className="w-56 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm" />
          <button className="rounded-lg border border-neutral-300 bg-white px-3 text-sm">Search</button>
        </form>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Package</th>
              <th className="px-4 py-3 font-medium">Link</th>
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                <td className="whitespace-nowrap px-4 py-3 font-mono">
                  <Link href={`/admin/orders/${o.id}`} className="text-brand hover:underline">{o.code}</Link>
                  {o.admin_note?.includes("MISMATCH") && <span className="ml-2 text-xs text-rose-600">⚠</span>}
                </td>
                <td className="px-4 py-3">{num(o.qty)} {o.package_name}</td>
                <td className="max-w-[16rem] truncate px-4 py-3">
                  <a href={o.target_url} target="_blank" rel="noopener noreferrer" className="hover:underline">{o.target_url}</a>
                </td>
                <td className="px-4 py-3">{peso(o.amount)}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-500">
                  {new Date(o.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })}
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-neutral-500">No orders here.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm">
          {pageNum > 1 && <Link href={qs({ page: String(pageNum - 1) })} className="underline">Previous</Link>}
          <span className="text-neutral-500">Page {pageNum} of {totalPages}</span>
          {pageNum < totalPages && <Link href={qs({ page: String(pageNum + 1) })} className="underline">Next</Link>}
        </div>
      )}
    </main>
  );
}
