import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { makeOrderCode } from "@/lib/orderCode";
import { cleanTarget, cleanContact } from "@/lib/validate";
import { createCheckoutSession } from "@/lib/paymongo";
import { SITE_URL, num } from "@/lib/site";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

type PkgRow = {
  id: number; slug: string; name: string; qty: number; price_php: number;
  platforms: { slug: string; name: string } | null;
};

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request.");
  }

  // Honeypot — pretend success-ish failure for bots without revealing why.
  if (typeof body.website === "string" && body.website.length > 0) return bad("Please try again.");

  const packageSlug = typeof body.packageSlug === "string" ? body.packageSlug : "";
  const targetInput = typeof body.targetUrl === "string" ? body.targetUrl : "";
  const contactInput = typeof body.contact === "string" ? body.contact : "";
  if (!packageSlug || !targetInput || !contactInput) return bad("Please fill in all fields.");

  const contact = cleanContact(contactInput);
  if (!contact) return bad("Please enter a valid email or mobile number.");

  const { data } = await db()
    .from("packages")
    .select("id, slug, name, qty, price_php, platforms(slug, name)")
    .eq("slug", packageSlug)
    .eq("active", true)
    .maybeSingle();
  const pkg = data as PkgRow | null;
  if (!pkg || !pkg.platforms) return bad("This package is not available.", 404);

  const target = cleanTarget(pkg.platforms.slug, targetInput);
  if (!target) return bad(`Please paste a valid ${pkg.platforms.name} link for this package.`);

  // Insert the order; retry on the (very unlikely) order-code collision.
  let order: { id: string; code: string; amount: number } | null = null;
  for (let attempt = 0; attempt < 3 && !order; attempt++) {
    const { data: row, error } = await db()
      .from("orders")
      .insert({
        code: makeOrderCode(),
        package_id: pkg.id,
        package_name: pkg.name,
        qty: pkg.qty,
        target_url: target,
        contact,
        amount: pkg.price_php, // price always comes from the database, never the browser
        status: "pending",
      })
      .select("id, code, amount")
      .single();
    if (row) order = row;
    else if (error?.code !== "23505") {
      console.error("order insert failed", error);
      break;
    }
  }
  if (!order) return bad("Could not create your order. Please try again.", 500);

  const session = await createCheckoutSession({
    code: order.code,
    metadata: { order_id: order.id, kind: "order" },
    amountPhp: order.amount,
    itemName: `${num(pkg.qty)} ${pkg.name}`,
    description: `Order ${order.code}`,
    successUrl: `${SITE_URL}/order/${order.code}?paid=1`,
    cancelUrl: `${SITE_URL}/checkout/${pkg.slug}`,
    email: contact.includes("@") ? contact : undefined,
  });

  if (!session) {
    await db().from("orders").update({ status: "cancelled", admin_note: "Checkout session creation failed" }).eq("id", order.id);
    return bad("Payment is unavailable right now. Please try again in a few minutes.", 502);
  }

  await db().from("orders").update({ checkout_session_id: session.id }).eq("id", order.id);

  return NextResponse.json({ code: order.code, paymentUrl: session.url });
}
