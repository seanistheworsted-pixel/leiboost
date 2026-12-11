import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireCustomer } from "@/lib/auth";
import { TICKET_STATUS } from "@/lib/site";
import TicketThread, { type Msg } from "@/components/TicketThread";
import { replyTicket } from "../../actions";

export default async function MyTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await requireCustomer(`/account/tickets/${id}`);

  const { data: t } = await db()
    .from("tickets")
    .select("id, number, subject, status, kind, orders!tickets_order_id_fkey(code)")
    .eq("id", id)
    .eq("user_id", c.id)
    .maybeSingle();
  if (!t) notFound();
  const { data: msgs } = await db()
    .from("ticket_messages").select("id, author, body, created_at").eq("ticket_id", id).order("created_at");
  const order = t.orders as unknown as { code: string } | null;

  return (
    <main className="max-w-2xl">
      <Link href="/account/tickets" className="text-sm text-neutral-500 hover:text-neutral-900">← Support</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">#{t.number} {t.subject}</h1>
        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs">{TICKET_STATUS[t.status]}</span>
      </div>
      {order && <p className="mt-1 text-sm text-neutral-500">Order <Link href={`/account/orders/${order.code}`} className="font-mono underline">{order.code}</Link></p>}

      <div className="mt-6"><TicketThread messages={(msgs ?? []) as Msg[]} viewer="customer" /></div>

      {t.status === "closed" ? (
        <p className="mt-6 text-sm text-neutral-500">This ticket is closed. <Link href="/account/tickets/new" className="underline">Open a new one</Link> if you need more help.</p>
      ) : (
        <form action={replyTicket} className="mt-6 space-y-3">
          <input type="hidden" name="id" value={t.id} />
          <textarea name="body" required rows={4} maxLength={4000} placeholder="Write a reply…"
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900" />
          <button className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700">Send reply</button>
        </form>
      )}
    </main>
  );
}
