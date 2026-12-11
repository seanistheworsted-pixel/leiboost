import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireCustomer } from "@/lib/auth";
import { fmtDate, TICKET_STATUS } from "@/lib/site";

export default async function MyTickets() {
  const c = await requireCustomer("/account/tickets");
  const { data } = await db()
    .from("tickets")
    .select("id, number, subject, kind, status, updated_at")
    .eq("user_id", c.id)
    .order("updated_at", { ascending: false })
    .limit(100);

  return (
    <main>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Support</h1>
        <Link href="/account/tickets/new" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">New ticket</Link>
      </div>
      {(data ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">No tickets yet. Questions about an order? Open a ticket and we&apos;ll reply here.</p>
      ) : (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {data!.map((t) => (
            <li key={t.id}>
              <Link href={`/account/tickets/${t.id}`} className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-neutral-50">
                <span className="min-w-0 truncate"><span className="text-neutral-500">#{t.number}</span> {t.subject}</span>
                <span className="flex shrink-0 items-center gap-3 text-xs text-neutral-500">
                  <span className={`rounded-full px-2 py-0.5 ${t.status === "answered" ? "bg-emerald-50 text-emerald-800" : t.status === "open" ? "bg-amber-50 text-amber-800" : "bg-neutral-100"}`}>{TICKET_STATUS[t.status]}</span>
                  {fmtDate(t.updated_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
