import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { peso, fmtDate } from "@/lib/site";

const PAGE = 50;

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const { q = "", page = "1" } = await searchParams;
  const n = Math.max(1, Number(page) || 1);
  const term = q.trim().replace(/[%,()]/g, "");

  let query = db()
    .from("profiles")
    .select("id, email, full_name, is_blocked, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((n - 1) * PAGE, n * PAGE - 1);
  if (term) query = query.or(`email.ilike.%${term}%,full_name.ilike.%${term}%`);
  const { data: users, count } = await query;

  const ids = (users ?? []).map((u) => u.id);
  const { data: balances } = ids.length
    ? await db().from("wallet_balances").select("user_id, balance").in("user_id", ids)
    : { data: [] };
  const bal = new Map((balances ?? []).map((b) => [b.user_id, b.balance as number]));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <main>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Customers <span className="text-sm font-normal text-neutral-500">({count ?? 0})</span></h1>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Email or name" className="w-56 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm" />
          <button className="rounded-lg border border-neutral-300 bg-white px-3 text-sm">Search</button>
        </form>
      </div>
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs text-neutral-500">
            <tr><th className="px-4 py-3 font-medium">Customer</th><th className="px-4 py-3 font-medium">Balance</th><th className="px-4 py-3 font-medium">Joined</th><th className="px-4 py-3 font-medium"></th></tr>
          </thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/users/${u.id}`} className="font-medium text-brand hover:underline">{u.full_name || u.email}</Link>
                  {u.full_name && <span className="block text-xs text-neutral-500">{u.email}</span>}
                </td>
                <td className="px-4 py-3">{peso(bal.get(u.id) ?? 0)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{fmtDate(u.created_at)}</td>
                <td className="px-4 py-3">{u.is_blocked && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-700">On hold</span>}</td>
              </tr>
            ))}
            {(users ?? []).length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-neutral-500">No customers found.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-4 flex justify-end gap-3 text-sm">
          {n > 1 && <Link href={`?q=${encodeURIComponent(q)}&page=${n - 1}`} className="underline">Previous</Link>}
          <span className="text-neutral-500">Page {n} of {pages}</span>
          {n < pages && <Link href={`?q=${encodeURIComponent(q)}&page=${n + 1}`} className="underline">Next</Link>}
        </div>
      )}
    </main>
  );
}
