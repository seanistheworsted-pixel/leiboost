import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { fmtDate, TICKET_STATUS } from "@/lib/site";

export default async function AdminTickets({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status = "open" } = await searchParams;
  let q = db()
    .from("tickets")
    .select("id, number, subject, kind, status, updated_at, profiles!tickets_user_id_fkey(email, full_name)")
    .order("updated_at", { ascending: status === "open" })
    .limit(200);
  if (status !== "all") q = q.eq("status", status);
  const { data } = await q;

  return (
    <main>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="mr-4 text-xl font-semibold">Tickets</h1>
        {["open", "answered", "closed", "all"].map((s) => (
          <Link key={s} href={`?status=${s}`}
                className={`rounded-full px-3 py-1 text-xs ring-1 ring-inset ${s === status ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white ring-neutral-300"}`}>
            {s === "all" ? "All" : TICKET_STATUS[s]}
          </Link>
        ))}
      </div>
      <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {(data ?? []).map((t) => {
          const p = t.profiles as unknown as { email: string; full_name: string | null } | null;
          return (
            <li key={t.id}>
              <Link href={`/admin/tickets/${t.id}`} className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-neutral-50">
                <span className="min-w-0 truncate">
                  <span className="text-neutral-500">#{t.number}</span>{" "}
                  {t.kind === "refill" && <span className="mr-1 rounded bg-indigo-50 px-1.5 text-xs text-indigo-700">Refill</span>}
                  {t.subject}
                  <span className="ml-2 text-xs text-neutral-500">{p?.full_name || p?.email}</span>
                </span>
                <span className="shrink-0 text-xs text-neutral-500">{fmtDate(t.updated_at)}</span>
              </Link>
            </li>
          );
        })}
        {(data ?? []).length === 0 && <li className="px-4 py-10 text-center text-sm text-neutral-500">Nothing here. 🎉</li>}
      </ul>
    </main>
  );
}
