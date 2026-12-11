import { db } from "@/lib/supabase";
import { requireAdmin } from "@/lib/adminAuth";
import { savePackage, createPackage } from "../../actions";

type PkgRow = {
  id: number; slug: string; name: string; qty: number; price_php: number; delivery_note: string;
  refill_days: number; provider_service_id: string | null; sort_order: number; active: boolean;
  platforms: { name: string; sort_order: number } | null;
};

const ERRORS: Record<string, string> = {
  invalid: "Check the fields — name, quantity and price are required and must be positive.",
  duplicate: "A package with the same platform, name and quantity already exists.",
};

const input = "rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm";

export default async function AdminPackages({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const { error } = await searchParams;
  const [{ data: pkgs }, { data: platforms }] = await Promise.all([
    db().from("packages").select("id, slug, name, qty, price_php, delivery_note, refill_days, provider_service_id, sort_order, active, platforms(name, sort_order)"),
    db().from("platforms").select("id, name").order("sort_order"),
  ]);

  const rows = ((pkgs ?? []) as unknown as PkgRow[]).sort(
    (a, b) => (a.platforms?.sort_order ?? 0) - (b.platforms?.sort_order ?? 0) || a.sort_order - b.sort_order,
  );

  return (
    <main className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Packages</h1>
        <p className="mt-1 text-sm text-neutral-500">Price changes show on the site immediately. Set prices 2–4× your provider cost.</p>
      </div>
      {error && ERRORS[error] && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{ERRORS[error]}</p>}

      <div className="space-y-3">
        {rows.map((p) => (
          <form key={p.id} action={savePackage}
                className={`grid grid-cols-2 items-end gap-3 rounded-xl border bg-white p-4 md:grid-cols-[7rem_1fr_6rem_6rem_1fr_5rem_7rem_4rem_auto_auto] ${p.active ? "border-neutral-200" : "border-dashed border-neutral-300 opacity-70"}`}>
            <input type="hidden" name="id" value={p.id} />
            <div className="text-xs text-neutral-500">{p.platforms?.name}<div className="truncate font-mono text-[10px]">{p.slug}</div></div>
            <label className="text-xs text-neutral-500">Name<input name="name" defaultValue={p.name} className={`${input} mt-1 w-full`} /></label>
            <label className="text-xs text-neutral-500">Qty<input name="qty" type="number" min={1} defaultValue={p.qty} className={`${input} mt-1 w-full`} /></label>
            <label className="text-xs text-neutral-500">Price ₱<input name="price_php" type="number" min={1} defaultValue={p.price_php} className={`${input} mt-1 w-full`} /></label>
            <label className="text-xs text-neutral-500">Delivery note<input name="delivery_note" defaultValue={p.delivery_note} className={`${input} mt-1 w-full`} /></label>
            <label className="text-xs text-neutral-500">Refill days<input name="refill_days" type="number" min={0} defaultValue={p.refill_days} className={`${input} mt-1 w-full`} /></label>
            <label className="text-xs text-neutral-500">Provider svc ID<input name="provider_service_id" defaultValue={p.provider_service_id ?? ""} className={`${input} mt-1 w-full font-mono`} /></label>
            <label className="text-xs text-neutral-500">Order<input name="sort_order" type="number" defaultValue={p.sort_order} className={`${input} mt-1 w-full`} /></label>
            <label className="flex items-center gap-1.5 pb-2 text-xs"><input type="checkbox" name="active" defaultChecked={p.active} /> Live</label>
            <button className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm text-white">Save</button>
          </form>
        ))}
      </div>

      <form action={createPackage} className="grid grid-cols-2 items-end gap-3 rounded-xl border border-neutral-200 bg-white p-5 md:grid-cols-6">
        <h2 className="col-span-2 text-sm font-semibold md:col-span-6">Add a package <span className="font-normal text-neutral-500">(starts hidden — tick Live after checking)</span></h2>
        <label className="text-xs text-neutral-500">Platform
          <select name="platform_id" className={`${input} mt-1 w-full`}>
            {(platforms ?? []).map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-neutral-500">Name<input name="name" placeholder="TikTok Followers" required className={`${input} mt-1 w-full`} /></label>
        <label className="text-xs text-neutral-500">Qty<input name="qty" type="number" min={1} required className={`${input} mt-1 w-full`} /></label>
        <label className="text-xs text-neutral-500">Price ₱<input name="price_php" type="number" min={1} required className={`${input} mt-1 w-full`} /></label>
        <label className="text-xs text-neutral-500">Refill days<input name="refill_days" type="number" min={0} defaultValue={0} className={`${input} mt-1 w-full`} /></label>
        <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white">Add</button>
      </form>
    </main>
  );
}
