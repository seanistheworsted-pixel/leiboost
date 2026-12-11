import Link from "next/link";
import { peso, num } from "@/lib/site";

export type Pkg = {
  slug: string;
  name: string;
  qty: number;
  price_php: number;
  delivery_note: string;
  refill_days: number;
  sort_order?: number;
};

export default function PackageCard({ pkg }: { pkg: Pkg }) {
  return (
    <div className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5">
      <p className="text-sm text-neutral-500">{pkg.name}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{num(pkg.qty)}</p>
      <p className="mt-3 text-lg font-medium">{peso(pkg.price_php)}</p>
      <ul className="mt-3 flex-1 space-y-1 text-xs text-neutral-500">
        <li>{pkg.delivery_note}</li>
        <li>{pkg.refill_days > 0 ? `${pkg.refill_days}-day refill guarantee` : "No refill"}</li>
      </ul>
      <Link href={`/checkout/${pkg.slug}`}
            className="mt-5 block rounded-lg bg-neutral-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-neutral-700">
        Buy now
      </Link>
    </div>
  );
}
