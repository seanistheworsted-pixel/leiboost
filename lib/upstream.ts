import "server-only";

// Standard SMM panel API ("API v2"): one URL, form-encoded POST, `key` + `action`.
// Works with most panels. Check your provider's docs and adjust if theirs differs.

const url = () => process.env.UPSTREAM_API_URL ?? "";
const key = () => process.env.UPSTREAM_API_KEY ?? "";

export const upstreamConfigured = () => Boolean(url() && key());

async function call(params: Record<string, string>): Promise<unknown> {
  const res = await fetch(url(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key: key(), ...params }).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON response (${res.status}): ${text.slice(0, 120)}`);
  }
}

export async function upstreamAddOrder(input: { service: string; link: string; quantity: number }):
  Promise<{ order: string } | { error: string }> {
  try {
    const data = (await call({ action: "add", service: input.service, link: input.link, quantity: String(input.quantity) })) as {
      order?: number | string; error?: string;
    };
    if (data?.order !== undefined && data.order !== null) return { order: String(data.order) };
    return { error: data?.error ?? "Unknown response" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export type UpstreamStatus = {
  status?: string; // "Pending" | "In progress" | "Processing" | "Completed" | "Partial" | "Canceled"
  start_count?: string | number;
  remains?: string | number;
  error?: string;
};

/** Status for up to 100 provider order IDs in one call. */
export async function upstreamStatuses(ids: string[]): Promise<Record<string, UpstreamStatus>> {
  if (ids.length === 0) return {};
  if (ids.length === 1) {
    const one = (await call({ action: "status", order: ids[0] })) as UpstreamStatus;
    return { [ids[0]]: one };
  }
  return (await call({ action: "status", orders: ids.join(",") })) as Record<string, UpstreamStatus>;
}

export async function upstreamBalance(): Promise<{ balance?: string; currency?: string; error?: string }> {
  try {
    return (await call({ action: "balance" })) as { balance?: string; currency?: string };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export async function upstreamRefill(providerOrderId: string): Promise<{ refill?: string | number; error?: string }> {
  try {
    return (await call({ action: "refill", order: providerOrderId })) as { refill?: string | number; error?: string };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Map a provider status to our order status. null = still running. */
export function mapProviderStatus(s: string | undefined): "completed" | "partial" | "cancelled" | null {
  const v = (s ?? "").toLowerCase().replace(/\s+/g, "");
  if (v === "completed") return "completed";
  if (v === "partial") return "partial";
  if (v === "canceled" || v === "cancelled" || v === "refunded") return "cancelled";
  return null;
}

/** Pesos to refund for undelivered quantity (rounded down, never more than paid minus refunded). */
export function refundFor(amount: number, qty: number, remains: number, alreadyRefunded: number) {
  const r = Math.max(0, Math.min(qty, Math.floor(remains)));
  const due = Math.floor((amount * r) / qty);
  return Math.max(0, Math.min(due, amount - alreadyRefunded));
}
