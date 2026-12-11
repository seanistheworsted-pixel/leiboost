import "server-only";
import { db } from "@/lib/supabase";

type MarkPaidInput = {
  orderId: string;
  amountPhp: number;
  provider: "paymongo" | "manual";
  providerRef: string | null;
  method: string | null;
  raw?: unknown;
};

/**
 * Moves an order from `pending` to `paid` exactly once.
 * The update is conditional on status = 'pending', so two webhook deliveries
 * arriving at the same moment cannot both succeed.
 * Returns "paid" | "duplicate" | "not_pending" | "error".
 */
export async function markOrderPaid(input: MarkPaidInput) {
  const now = new Date().toISOString();
  const { data: updated, error } = await db()
    .from("orders")
    .update({ status: "paid", paid_at: now, payment_method: input.method, paid_with: input.provider })
    .eq("id", input.orderId)
    .eq("status", "pending")
    .select("id");

  if (error) {
    console.error("markOrderPaid update failed", error);
    return "error" as const;
  }
  if (!updated || updated.length === 0) return "not_pending" as const;

  const { error: payErr } = await db().from("payments").insert({
    order_id: input.orderId,
    provider: input.provider,
    provider_ref: input.providerRef,
    amount: input.amountPhp,
    method: input.method,
    status: "paid",
    paid_at: now,
    raw: input.raw ?? null,
  });
  if (payErr && payErr.code !== "23505") console.error("payment insert failed", payErr);

  return "paid" as const;
}

export async function appendAdminNote(orderId: string, note: string) {
  const { data } = await db().from("orders").select("admin_note").eq("id", orderId).maybeSingle();
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const next = [data?.admin_note, `[${stamp}] ${note}`].filter(Boolean).join("\n");
  await db().from("orders").update({ admin_note: next }).eq("id", orderId);
}
