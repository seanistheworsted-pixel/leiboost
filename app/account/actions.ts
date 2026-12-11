"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { requireCustomer, safeNext } from "@/lib/auth";
import { makeOrderCode, makeTopupCode } from "@/lib/orderCode";
import { cleanTarget } from "@/lib/validate";
import { createCheckoutSession } from "@/lib/paymongo";
import { autoFulfil } from "@/lib/fulfil";
import { SITE_URL, MIN_TOPUP, MAX_TOPUP, num } from "@/lib/site";
import { refillEligible } from "@/lib/refill";

function go(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params).toString()}`);
}

// ---------- Top up ------------------------------------------------------

export async function createTopup(formData: FormData) {
  const c = await requireCustomer("/account/funds");
  if (c.is_blocked) go("/account/funds", { error: "blocked" });
  const amount = Math.round(Number(formData.get("amount")));
  const next = safeNext(formData.get("next"), "/account/funds");
  if (!(amount >= MIN_TOPUP && amount <= MAX_TOPUP)) go("/account/funds", { error: "amount", next });

  let topup: { id: string; code: string } | null = null;
  for (let i = 0; i < 3 && !topup; i++) {
    const { data, error } = await db()
      .from("topups")
      .insert({ code: makeTopupCode(), user_id: c.id, amount })
      .select("id, code")
      .single();
    if (data) topup = data;
    else if (error?.code !== "23505") break;
  }
  if (!topup) go("/account/funds", { error: "failed", next });

  const session = await createCheckoutSession({
    code: topup.code,
    metadata: { topup_id: topup.id, kind: "topup" },
    amountPhp: amount,
    itemName: `Wallet top-up ₱${num(amount)}`,
    description: `Top-up ${topup.code}`,
    successUrl: `${SITE_URL}/account/funds?topup=${topup.code}&next=${encodeURIComponent(next)}`,
    cancelUrl: `${SITE_URL}/account/funds?next=${encodeURIComponent(next)}`,
    email: c.email,
  });
  if (!session) {
    await db().from("topups").update({ status: "cancelled", admin_note: "Checkout creation failed" }).eq("id", topup.id);
    go("/account/funds", { error: "payment", next });
  }
  await db().from("topups").update({ checkout_session_id: session.id }).eq("id", topup.id);
  redirect(session.url);
}

// ---------- Pay for an order with the wallet ------------------------------

const RPC_ERRORS: Record<string, string> = {
  INSUFFICIENT_FUNDS: "funds",
  BLOCKED: "blocked",
  NO_PACKAGE: "package",
};

export async function placeWalletOrder(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const c = await requireCustomer(`/checkout/${slug}`);
  const targetInput = String(formData.get("target") ?? "");
  const back = `/checkout/${slug}`;

  const { data: pkg } = await db()
    .from("packages")
    .select("id, platforms(slug)")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (!pkg) go(back, { error: "package" });
  const platform = (pkg.platforms as unknown as { slug: string } | null)?.slug ?? "";
  const target = cleanTarget(platform, targetInput);
  if (!target) go(back, { error: "link", target: targetInput.slice(0, 300) });

  let code: string | null = null;
  let orderId: string | null = null;
  for (let i = 0; i < 3 && !code; i++) {
    const { data, error } = await db().rpc("place_wallet_order", {
      p_user: c.id, p_package_id: pkg.id, p_code: makeOrderCode(), p_target: target,
    });
    if (!error && data?.[0]) {
      code = data[0].code;
      orderId = data[0].order_id;
      break;
    }
    const known = Object.keys(RPC_ERRORS).find((k) => error?.message?.includes(k));
    if (known) go(back, { error: RPC_ERRORS[known], target });
    if (error?.code !== "23505") {
      console.error("place_wallet_order", error);
      go(back, { error: "failed", target });
    }
  }
  if (!code || !orderId) go(back, { error: "failed", target });

  const id = orderId;
  after(() => autoFulfil(id));
  revalidatePath("/account");
  go(`/account/orders/${code}`, { placed: "1" });
}

// ---------- Tickets & refills ---------------------------------------------

const KINDS = ["support", "payment", "other"];

export async function createTicket(formData: FormData) {
  const c = await requireCustomer("/account/tickets/new");
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 120);
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const kind = KINDS.includes(String(formData.get("kind"))) ? String(formData.get("kind")) : "support";
  const orderCode = String(formData.get("order_code") ?? "").trim().toUpperCase();
  if (!subject || !body) go("/account/tickets/new", { error: "empty" });

  let orderId: string | null = null;
  if (orderCode) {
    const { data } = await db().from("orders").select("id").eq("code", orderCode).eq("user_id", c.id).maybeSingle();
    if (!data) go("/account/tickets/new", { error: "order" });
    orderId = data.id;
  }

  const { data: ticket } = await db()
    .from("tickets")
    .insert({ user_id: c.id, order_id: orderId, kind, subject })
    .select("id")
    .single();
  if (!ticket) go("/account/tickets/new", { error: "failed" });
  await db().from("ticket_messages").insert({ ticket_id: ticket.id, author: "customer", body });
  redirect(`/account/tickets/${ticket.id}`);
}

export async function replyTicket(formData: FormData) {
  const c = await requireCustomer("/account/tickets");
  const id = String(formData.get("id"));
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const { data: t } = await db().from("tickets").select("id, status").eq("id", id).eq("user_id", c.id).maybeSingle();
  if (!t || !body) redirect(`/account/tickets/${id}`);
  await db().from("ticket_messages").insert({ ticket_id: id, author: "customer", body });
  await db().from("tickets").update({ status: "open" }).eq("id", id);
  revalidatePath(`/account/tickets/${id}`);
}

export async function requestRefill(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const c = await requireCustomer(`/account/orders/${code}`);
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);

  const { data: o } = await db()
    .from("orders")
    .select("id, code, status, completed_at, packages(refill_days)")
    .eq("code", code)
    .eq("user_id", c.id)
    .maybeSingle();
  if (!o) redirect("/account/orders");
  const days = (o.packages as unknown as { refill_days: number } | null)?.refill_days ?? 0;
  const eligible = refillEligible(o.status, o.completed_at, days);
  if (!eligible) go(`/account/orders/${code}`, { error: "refill" });

  const { data: ticket, error } = await db()
    .from("tickets")
    .insert({ user_id: c.id, order_id: o.id, kind: "refill", subject: `Refill request — ${o.code}` })
    .select("id")
    .single();
  if (error?.code === "23505") go(`/account/orders/${code}`, { error: "refill-open" });
  if (!ticket) go(`/account/orders/${code}`, { error: "failed" });
  await db().from("ticket_messages").insert({
    ticket_id: ticket.id,
    author: "customer",
    body: note || "My count dropped. Please refill this order.",
  });
  redirect(`/account/tickets/${ticket.id}`);
}
