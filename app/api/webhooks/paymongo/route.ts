import { NextResponse, after } from "next/server";
import { db } from "@/lib/supabase";
import { verifyWebhookSignature } from "@/lib/paymongo";
import { markOrderPaid, appendAdminNote } from "@/lib/orders";
import { autoFulfil } from "@/lib/fulfil";

// PayMongo retries webhooks that don't get a 2xx. Return 200 for anything we
// have deliberately handled or ignored; only bad signatures get a 401.
const ok = () => NextResponse.json({ ok: true });
const retry = (e: unknown) => {
  console.error("webhook DB error — asking PayMongo to retry", e);
  return NextResponse.json({ error: "retry" }, { status: 500 });
};

type PaymentObj = {
  id: string;
  attributes: { amount: number; status: string; source?: { type?: string }; payment_method_used?: string };
};
type CheckoutSession = {
  id?: string;
  attributes?: { reference_number?: string; payments?: PaymentObj[] };
};
type WebhookEvent = {
  data?: { id?: string; attributes?: { type?: string; livemode?: boolean; data?: CheckoutSession } };
};

export async function POST(req: Request) {
  const raw = await req.text(); // raw body is required for signature verification

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  const livemode = Boolean(event?.data?.attributes?.livemode);
  if (!verifyWebhookSignature(raw, req.headers.get("paymongo-signature"), livemode)) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }

  if (event?.data?.attributes?.type !== "checkout_session.payment.paid") return ok();

  const session = event?.data?.attributes?.data;
  const reference = session?.attributes?.reference_number;
  const payment = (session?.attributes?.payments ?? []).find((p) => p?.attributes?.status === "paid");
  if (!reference || !payment) return ok();

  const paid = {
    centavos: payment.attributes.amount,
    method: payment.attributes.payment_method_used ?? payment.attributes.source?.type ?? null,
    paymentId: payment.id,
    sessionId: session?.id ?? null,
    eventId: event?.data?.id ?? null,
  };

  return reference.startsWith("TOP-") ? handleTopup(reference, paid) : handleOrder(reference, paid);
}

type Paid = { centavos: number; method: string | null; paymentId: string; sessionId: string | null; eventId: string | null };

async function handleTopup(code: string, p: Paid) {
  const { data: t, error: readErr } = await db()
    .from("topups").select("id, amount, status, checkout_session_id").eq("code", code).maybeSingle();
  if (readErr) return retry(readErr); // database hiccup: make PayMongo resend
  if (!t) {
    console.warn("webhook for unknown top-up", code);
    return ok();
  }
  const note = async (msg: string) => {
    await db().from("topups").update({ admin_note: msg }).eq("id", t.id);
  };

  if (p.centavos !== t.amount * 100) {
    await note(`AMOUNT MISMATCH: paid ₱${p.centavos / 100}, expected ₱${t.amount} (payment ${p.paymentId}). Not credited.`);
    return ok();
  }
  if (t.checkout_session_id && p.sessionId && t.checkout_session_id !== p.sessionId) {
    await note(`Session mismatch: webhook ${p.sessionId}, stored ${t.checkout_session_id}. Not credited.`);
    return ok();
  }

  const { data, error } = await db().rpc("credit_topup", {
    p_topup_id: t.id, p_method: p.method, p_provider: "paymongo", p_ref: p.paymentId,
  });
  if (error) {
    console.error("credit_topup failed", error);
    return NextResponse.json({ error: "retry" }, { status: 500 });
  }
  if (data === "not_pending" && t.status === "cancelled") {
    await note(`Payment ${p.paymentId} arrived for a cancelled top-up. Review and credit manually if valid.`);
  }
  return ok();
}

async function handleOrder(code: string, p: Paid) {
  const { data: order, error: readErr } = await db()
    .from("orders").select("id, status, amount, checkout_session_id").eq("code", code).maybeSingle();
  if (readErr) return retry(readErr);
  if (!order) {
    console.warn("webhook for unknown order", code);
    return ok();
  }

  if (p.centavos !== order.amount * 100) {
    await appendAdminNote(order.id, `AMOUNT MISMATCH: paid ₱${p.centavos / 100}, expected ₱${order.amount} (payment ${p.paymentId}). Not marked paid.`);
    return ok();
  }
  if (order.checkout_session_id && p.sessionId && order.checkout_session_id !== p.sessionId) {
    await appendAdminNote(order.id, `Session mismatch: webhook ${p.sessionId}, stored ${order.checkout_session_id}. Not marked paid.`);
    return ok();
  }

  const result = await markOrderPaid({
    orderId: order.id,
    amountPhp: order.amount,
    provider: "paymongo",
    providerRef: p.paymentId,
    method: p.method,
    raw: { event_id: p.eventId, session_id: p.sessionId, payment_id: p.paymentId },
  });

  if (result === "paid") after(() => autoFulfil(order.id));
  if (result === "not_pending" && ["cancelled", "failed"].includes(order.status)) {
    await appendAdminNote(order.id, `Payment ${p.paymentId} received while order was "${order.status}". Review.`);
  }
  if (result === "error") return NextResponse.json({ error: "retry" }, { status: 500 });
  return ok();
}
