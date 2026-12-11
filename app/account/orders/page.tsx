import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireCustomer } from "@/lib/auth";
import OrderTable, { type OrderListRow } from "@/components/OrderTable";

const PAGE = 25;

export default async function MyOrders({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page = "1" } = await searchParams;
  const c = await requireCustomer("/account/orders");
  const n = Math.max(1, Number(page) || 1);
  const { data, count } = await db()
    .from("orders")
    .select("id, code, package_name, qty, target_url, amount, status, created_at, refunded_amount", { count: "exact" })
    .eq("user_id", c.id)
    .order("created_at", { ascending: false })
    .range((n - 1) * PAGE, n * PAGE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <main>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Orders</h1>
      <OrderTable orders={(data ?? []) as OrderListRow[]} hrefBase="/account/orders" />
      {pages > 1 && (
        <div className="mt-4 flex justify-end gap-3 text-sm">
          {n > 1 && <Link href={`?page=${n - 1}`} className="underline">Previous</Link>}
          <span className="text-neutral-500">Page {n} of {pages}</span>
          {n < pages && <Link href={`?page=${n + 1}`} className="underline">Next</Link>}
        </div>
      )}
    </main>
  );
}
