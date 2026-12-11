import "server-only";
import { db } from "@/lib/supabase";
import { appendAdminNote } from "@/lib/orders";
import { upstreamConfigured, upstreamAddOrder } from "@/lib/upstream";

/**
 * Sends a paid order to the upstream panel. Safe to call more than once:
 * the order is first "claimed" with a conditional update (paid → processing,
 * no provider ID yet), so only one caller ever places it upstream.
 * Returns a short result string for the admin UI.
 */
export async function sendToProvider(orderId: string, by = "system"): Promise<string> {
  if (!upstreamConfigured()) return "Upstream panel is not configured.";

  const { data: order } = await db()
    .from("orders")
    .select("id, code, status, qty, target_url, provider_order_id, packages(provider_service_id)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return "Order not found.";
  const serviceId = (order.packages as unknown as { provider_service_id: string | null } | null)?.provider_service_id;
  if (!serviceId) return "This package has no provider service ID.";
  if (order.status !== "paid" || order.provider_order_id) return "Order is not waiting to be sent.";

  const { data: claimed } = await db()
    .from("orders")
    .update({ status: "processing", provider_status: "sending" })
    .eq("id", orderId)
    .eq("status", "paid")
    .is("provider_order_id", null)
    .select("id");
  if (!claimed || claimed.length === 0) return "Order was already sent.";

  const result = await upstreamAddOrder({ service: serviceId, link: order.target_url, quantity: order.qty });

  if ("order" in result) {
    await db().from("orders")
      .update({ provider_order_id: result.order, provider_status: "Pending", last_synced_at: new Date().toISOString() })
      .eq("id", orderId);
    await appendAdminNote(orderId, `Sent to provider by ${by} → provider order ${result.order}`);
    return `Sent. Provider order ${result.order}.`;
  }

  // Put it back in the queue so an admin can retry or launch it by hand.
  await db().from("orders").update({ status: "paid", provider_status: null }).eq("id", orderId);
  await appendAdminNote(orderId, `Provider rejected order (${by}): ${result.error}`);
  return `Provider error: ${result.error}`;
}

/** Fire-and-forget auto-fulfilment, when AUTO_FULFIL=true. */
export async function autoFulfil(orderId: string) {
  if (process.env.AUTO_FULFIL !== "true") return;
  try {
    await sendToProvider(orderId, "auto");
  } catch (e) {
    console.error("autoFulfil failed", e);
  }
}
