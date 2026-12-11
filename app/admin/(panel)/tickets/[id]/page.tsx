import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { TICKET_STATUS, fmtDate, num } from "@/lib/site";
import { upstreamConfigured } from "@/lib/upstream";
import TicketThread, { type Msg } from "@/components/TicketThread";
import StatusBadge from "@/components/StatusBadge";
import { adminReplyTicket, reopenTicket, providerRefill } from "../../../actions";

export default async function AdminTicket({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { msg } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: t } = await db()
    .from("tickets")
    .select("id, number, subject, kind, status, created_at, user_id, profiles!tickets_user_id_fkey(email, full_name), orders!tickets_order_id_fkey(id, code, status, qty, package_name, target_url, completed_at, provider_order_id)")
    .eq("id", id)
    .maybeSingle();
  if (!t) notFound();
  const { data: msgs } = await db().from("ticket_messages").select("id, author, body, created_at").eq("ticket_id", id).order("created_at");
  const p = t.profiles as unknown as { email: string; full_name: string | null } | null;
  const o = t.orders as unknown as {
    id: string; code: string; status: string; qty: number; package_name: string; target_url: string;
    completed_at: string | null; provider_order_id: string | null;
  } | null;

  return (
    <main className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="min-w-0">
        <Link href="/admin/tickets" className="text-sm text-neutral-500 hover:text-neutral-900">← Tickets</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">#{t.number} {t.subject}</h1>
          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs">{TICKET_STATUS[t.status]}</span>
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          <Link href={`/admin/users/${t.user_id}`} className="underline">{p?.full_name || p?.email}</Link> · opened {fmtDate(t.created_at)}
        </p>
        {msg && <p className="mt-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">{msg}</p>}

        <div className="mt-6"><TicketThread messages={(msgs ?? []) as Msg[]} viewer="admin" /></div>

        {t.status === "closed" ? (
          <form action={reopenTicket} className="mt-6">
            <input type="hidden" name="id" value={t.id} />
            <button className="rounded-lg border border-neutral-300 px-4 py-2 text-sm">Reopen</button>
          </form>
        ) : (
          <form action={adminReplyTicket} className="mt-6 space-y-3">
            <input type="hidden" name="id" value={t.id} />
            <textarea name="body" rows={4} maxLength={4000} placeholder="Reply to the customer…"
                      className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-medium text-white">Send reply</button>
              <button name="close" value="1" className="rounded-lg border border-neutral-300 px-4 py-2 text-sm">Send &amp; close</button>
            </div>
          </form>
        )}
      </section>

      <aside className="space-y-6">
        {o && (
          <div className="rounded-xl border border-neutral-200 bg-white p-5 text-sm">
            <h2 className="font-semibold">Order</h2>
            <p className="mt-2"><Link href={`/admin/orders/${o.id}`} className="font-mono text-brand hover:underline">{o.code}</Link></p>
            <div className="mt-2"><StatusBadge status={o.status} /></div>
            <p className="mt-2">{num(o.qty)} {o.package_name}</p>
            <a href={o.target_url} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-xs text-neutral-500 underline">{o.target_url}</a>
            <p className="mt-2 text-xs text-neutral-500">Completed {fmtDate(o.completed_at)} · provider #{o.provider_order_id ?? "—"}</p>
            {t.kind === "refill" && upstreamConfigured() && o.provider_order_id && (
              <form action={providerRefill} className="mt-4">
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="ticket_id" value={t.id} />
                <button className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white">Request refill at provider</button>
              </form>
            )}
          </div>
        )}
      </aside>
    </main>
  );
}
