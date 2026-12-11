import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireCustomer, getBalance } from "@/lib/auth";
import { peso } from "@/lib/site";
import OrderTable, { type OrderListRow } from "@/components/OrderTable";
import { Alert } from "@/components/AuthCard";

export default async function AccountHome({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const c = await requireCustomer();
  const [balance, { data: orders }, { count: active }, { count: openTickets }] = await Promise.all([
    getBalance(c.id),
    db().from("orders").select("id, code, package_name, qty, target_url, amount, status, created_at, refunded_amount")
      .eq("user_id", c.id).order("created_at", { ascending: false }).limit(5),
    db().from("orders").select("id", { count: "exact", head: true }).eq("user_id", c.id).in("status", ["paid", "processing"]),
    db().from("tickets").select("id", { count: "exact", head: true }).eq("user_id", c.id).neq("status", "closed"),
  ]);

  return (
    <main className="space-y-8">
      {notice === "password" && <Alert tone="success">Password updated.</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Wallet balance</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{peso(balance)}</p>
          <Link href="/account/funds" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Add funds →</Link>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Orders in progress</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{active ?? 0}</p>
          <Link href="/account/orders" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">View orders →</Link>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Open tickets</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{openTickets ?? 0}</p>
          <Link href="/account/tickets" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Support →</Link>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent orders</h2>
          <Link href="/#packages" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">New order</Link>
        </div>
        <OrderTable orders={(orders ?? []) as OrderListRow[]} hrefBase="/account/orders" />
      </section>
    </main>
  );
}
