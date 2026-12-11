import Link from "next/link";
import { peso, num } from "@/lib/site";
import StatusBadge from "@/components/StatusBadge";

export type OrderListRow = {
  id: string; code: string; package_name: string; qty: number; target_url: string;
  amount: number; status: string; created_at: string; refunded_amount?: number;
};

export default function OrderTable({ orders, hrefBase }: { orders: OrderListRow[]; hrefBase: string }) {
  if (orders.length === 0)
    return <p className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">No orders yet.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-neutral-200 text-xs text-neutral-500">
          <tr>
            <th className="px-4 py-3 font-medium">Order</th>
            <th className="px-4 py-3 font-medium">Service</th>
            <th className="hidden px-4 py-3 font-medium 2xl:table-cell">Link</th>
            <th className="px-4 py-3 font-medium">Amount</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Date</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
              <td className="whitespace-nowrap px-4 py-3 font-mono"><Link href={`${hrefBase}/${hrefBase.startsWith("/admin") ? o.id : o.code}`} className="text-brand hover:underline">{o.code}</Link></td>
              <td className="min-w-[10rem] px-4 py-3">{num(o.qty)} {o.package_name}</td>
              <td className="hidden max-w-[12rem] truncate px-4 py-3 text-neutral-600 2xl:table-cell">{o.target_url}</td>
              <td className="whitespace-nowrap px-4 py-3">
                {peso(o.amount)}
                {!!o.refunded_amount && <span className="block text-xs text-emerald-700">−{peso(o.refunded_amount)} refunded</span>}
              </td>
              <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{new Date(o.created_at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
