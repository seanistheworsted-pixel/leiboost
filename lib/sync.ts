import "server-only";
import { db } from "@/lib/supabase";
import { appendAdminNote } from "@/lib/orders";
import { upstreamConfigured, upstreamStatuses, mapProviderStatus, refundFor } from "@/lib/upstream";

type Row = {
  id: string; code: string; user_id: string | null; qty: number; amount: number;
  refunded_amount: number; provider_order_id: string;
};

/**
 * Checks every order that's with the provider and updates it.
 * Partial / cancelled orders are refunded to the customer's wallet
 * (guest orders are flagged for a manual refund instead).
 */
export async function syncProviderOrders(limit = 100) {
  if (!upstreamConfigured()) return { checked: 0, updated: 0, refunded: 0, note: "upstream not configured" };

  const { data } = await db()
    .from("orders")
    .select("id, code, user_id, qty, amount, refunded_amount, provider_order_id")
    .eq("status", "processing")
    .not("provider_order_id", "is", null)
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  const rows = (data ?? []) as Row[];
  if (rows.length === 0) return { checked: 0, updated: 0, refunded: 0 };

  const statuses = await upstreamStatuses(rows.map((r) => r.provider_order_id));
  let updated = 0;
  let refunded = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const s = statuses[r.provider_order_id];
    if (!s || s.error) {
      await db().from("orders").update({ last_synced_at: now, provider_status: s?.error ? `error: ${s.error}`.slice(0, 120) : null }).eq("id", r.id);
      continue;
    }
    const remains = s.remains !== undefined && s.remains !== "" ? Math.max(0, Number(s.remains) || 0) : null;
    const startCount = s.start_count !== undefined && s.start_count !== "" ? Number(s.start_count) || 0 : null;
    const mapped = mapProviderStatus(s.status);

    const patch: Record<string, unknown> = {
      provider_status: s.status ?? null,
      remains,
      start_count: startCount,
      last_synced_at: now,
    };
    if (mapped) patch.status = mapped;

    // Only finalise an order once: the update is conditional on it still being "processing".
    const { data: changed } = await db().from("orders").update(patch).eq("id", r.id).eq("status", "processing").select("id");
    if (!mapped || !changed?.length) continue;
    updated++;

    const undelivered = mapped === "cancelled" ? r.qty : mapped === "partial" ? remains ?? 0 : 0;
    const due = refundFor(r.amount, r.qty, undelivered, r.refunded_amount);
    if (due <= 0) continue;

    if (r.user_id) {
      const { error } = await db().rpc("refund_order_to_wallet", {
        p_order_id: r.id, p_amount: due, p_note: `Auto refund — ${mapped} (${undelivered} undelivered) ${r.code}`, p_by: "auto",
      });
      if (error) await appendAdminNote(r.id, `Auto refund of ₱${due} FAILED: ${error.message}`);
      else {
        refunded += due;
        await appendAdminNote(r.id, `Provider ${mapped}: ₱${due} refunded to wallet automatically.`);
      }
    } else {
      await appendAdminNote(r.id, `Provider ${mapped}: guest order — refund ₱${due} manually (GCash/PayMongo).`);
    }
  }
  return { checked: rows.length, updated, refunded };
}
