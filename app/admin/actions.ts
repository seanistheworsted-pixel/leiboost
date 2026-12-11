"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { passwordMatches, startSession, endSession, requireAdmin } from "@/lib/adminAuth";
import { markOrderPaid, appendAdminNote } from "@/lib/orders";

const ADMIN_SETTABLE = ["processing", "completed", "partial", "failed", "refunded", "cancelled"];

export async function login(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  await new Promise((r) => setTimeout(r, 400)); // slow down guessing
  if (!passwordMatches(pw)) redirect("/admin/login?error=1");
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export async function setOrderStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!ADMIN_SETTABLE.includes(status)) return;

  const { data: order } = await db().from("orders").select("status").eq("id", id).maybeSingle();
  if (!order) return;
  if (order.status === "pending" && !["cancelled", "failed"].includes(status)) {
    // An unpaid order can't jump to processing/completed — mark it paid first.
    redirect(`/admin/orders/${id}?error=unpaid`);
  }
  await db().from("orders").update({ status }).eq("id", id);
  await appendAdminNote(id, `Status → ${status}`);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin");
}

export async function saveOrderDetails(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const providerOrderId = String(formData.get("provider_order_id") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim();
  await db().from("orders").update({ provider_order_id: providerOrderId }).eq("id", id);
  if (note) await appendAdminNote(id, note);
  revalidatePath(`/admin/orders/${id}`);
}

export async function markPaidManually(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const ref = String(formData.get("reference") ?? "").trim();
  const method = String(formData.get("method") ?? "manual").trim() || "manual";
  if (!ref) redirect(`/admin/orders/${id}?error=ref`);

  const { data: order } = await db().from("orders").select("amount").eq("id", id).maybeSingle();
  if (!order) return;
  const result = await markOrderPaid({
    orderId: id,
    amountPhp: order.amount,
    provider: "manual",
    providerRef: `manual:${ref}`,
    method,
  });
  if (result === "paid") await appendAdminNote(id, `Marked paid manually (${method}, ref ${ref})`);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin");
}

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

export async function savePackage(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const price = Math.round(Number(formData.get("price_php")));
  const qty = Math.round(Number(formData.get("qty")));
  const refill = Math.max(0, Math.round(Number(formData.get("refill_days")) || 0));
  if (!id || !(price > 0) || !(qty > 0)) redirect("/admin/packages?error=invalid");
  await db().from("packages").update({
    name: String(formData.get("name") ?? "").trim(),
    qty,
    price_php: price,
    delivery_note: String(formData.get("delivery_note") ?? "").trim(),
    refill_days: refill,
    provider_service_id: String(formData.get("provider_service_id") ?? "").trim() || null,
    sort_order: Math.round(Number(formData.get("sort_order")) || 0),
    active: formData.get("active") === "on",
  }).eq("id", id);
  revalidatePath("/admin/packages");
  revalidatePath("/");
}

export async function createPackage(formData: FormData) {
  await requireAdmin();
  const platformId = Number(formData.get("platform_id"));
  const name = String(formData.get("name") ?? "").trim();
  const qty = Math.round(Number(formData.get("qty")));
  const price = Math.round(Number(formData.get("price_php")));
  if (!platformId || !name || !(qty > 0) || !(price > 0)) redirect("/admin/packages?error=invalid");

  const { data: platform } = await db().from("platforms").select("slug").eq("id", platformId).maybeSingle();
  const slug = slugify(`${platform?.slug ?? "pkg"}-${name}-${qty}`);
  const { error } = await db().from("packages").insert({
    platform_id: platformId,
    slug,
    name,
    qty,
    price_php: price,
    delivery_note: String(formData.get("delivery_note") ?? "").trim() || "Starts within 0–60 minutes",
    refill_days: Math.max(0, Math.round(Number(formData.get("refill_days")) || 0)),
    active: false, // new packages start hidden until you review them
  });
  if (error) redirect(`/admin/packages?error=${error.code === "23505" ? "duplicate" : "invalid"}`);
  revalidatePath("/admin/packages");
}

// ---------- v2: wallet, users, tickets, provider ---------------------------

export async function refundToWallet(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const amount = Math.round(Number(formData.get("amount")));
  const newStatus = String(formData.get("new_status") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const { error } = await db().rpc("refund_order_to_wallet", {
    p_order_id: id, p_amount: amount, p_note: note || null, p_by: "admin",
  });
  if (error) redirect(`/admin/orders/${id}?error=${encodeURIComponent(error.message.match(/[A-Z_]{4,}/)?.[0] ?? "refund")}`);
  if (["refunded", "partial", "cancelled"].includes(newStatus)) {
    await db().from("orders").update({ status: newStatus }).eq("id", id);
  }
  await appendAdminNote(id, `Refunded ₱${amount} to wallet${note ? ` — ${note}` : ""}${newStatus ? `; status → ${newStatus}` : ""}`);
  revalidatePath(`/admin/orders/${id}`);
}

export async function sendOrderToProvider(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { sendToProvider } = await import("@/lib/fulfil");
  const msg = await sendToProvider(id, "admin");
  redirect(`/admin/orders/${id}?msg=${encodeURIComponent(msg)}`);
}

export async function syncNow() {
  await requireAdmin();
  const { syncProviderOrders } = await import("@/lib/sync");
  const r = await syncProviderOrders();
  redirect(`/admin?status=processing&msg=${encodeURIComponent(`Checked ${r.checked}, updated ${r.updated}, refunded ₱${r.refunded}${"note" in r && r.note ? ` (${r.note})` : ""}`)}`);
}

export async function adjustUserBalance(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id"));
  const direction = formData.get("direction") === "debit" ? -1 : 1;
  const amount = Math.round(Number(formData.get("amount")));
  const note = String(formData.get("note") ?? "").trim();
  if (!(amount > 0) || !note) redirect(`/admin/users/${userId}?error=invalid`);
  const { error } = await db().rpc("adjust_balance", {
    p_user: userId, p_amount: direction * amount, p_note: note, p_by: "admin",
  });
  if (error) redirect(`/admin/users/${userId}?error=${error.message.includes("INSUFFICIENT") ? "funds" : "invalid"}`);
  revalidatePath(`/admin/users/${userId}`);
}

export async function setUserBlocked(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id"));
  const blocked = formData.get("blocked") === "1";
  await db().from("profiles").update({ is_blocked: blocked }).eq("id", userId);
  revalidatePath(`/admin/users/${userId}`);
}

export async function creditTopupManually(formData: FormData) {
  await requireAdmin();
  const topupId = String(formData.get("topup_id"));
  const userId = String(formData.get("user_id"));
  const ref = String(formData.get("reference") ?? "").trim();
  if (!ref) redirect(`/admin/users/${userId}?error=ref`);
  await db().rpc("credit_topup", { p_topup_id: topupId, p_method: "manual", p_provider: "manual", p_ref: `manual:${ref}` });
  revalidatePath(`/admin/users/${userId}`);
}

export async function adminReplyTicket(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const close = formData.get("close") === "1";
  if (body) await db().from("ticket_messages").insert({ ticket_id: id, author: "admin", body });
  await db().from("tickets").update({ status: close ? "closed" : body ? "answered" : "open" }).eq("id", id);
  revalidatePath(`/admin/tickets/${id}`);
}

export async function reopenTicket(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  await db().from("tickets").update({ status: "open" }).eq("id", id);
  revalidatePath(`/admin/tickets/${id}`);
}

export async function providerRefill(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const ticketId = String(formData.get("ticket_id") ?? "");
  const { data: o } = await db().from("orders").select("provider_order_id").eq("id", id).maybeSingle();
  if (!o?.provider_order_id) redirect(`/admin/tickets/${ticketId}?msg=${encodeURIComponent("No provider order ID on this order.")}`);
  const { upstreamRefill } = await import("@/lib/upstream");
  const r = await upstreamRefill(o.provider_order_id);
  const msg = r.refill !== undefined ? `Refill requested at provider (refill ${r.refill}).` : `Provider refill error: ${r.error ?? "unknown"}`;
  await appendAdminNote(id, msg);
  redirect(`/admin/tickets/${ticketId}?msg=${encodeURIComponent(msg)}`);
}
