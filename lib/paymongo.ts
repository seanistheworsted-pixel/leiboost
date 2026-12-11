import "server-only";
import crypto from "crypto";

const API = "https://api.paymongo.com/v1";

function authHeader() {
  const key = process.env.PAYMONGO_SECRET_KEY;
  if (!key) throw new Error("Missing PAYMONGO_SECRET_KEY");
  return "Basic " + Buffer.from(key + ":").toString("base64");
}

/** Payment methods shown on the PayMongo checkout page. Must be enabled on your PayMongo account. */
function methods(): string[] {
  const env = process.env.PAYMONGO_METHODS;
  return env ? env.split(",").map((s) => s.trim()).filter(Boolean) : ["gcash", "paymaya", "qrph", "card"];
}

export async function createCheckoutSession(input: {
  code: string; // PayMongo reference_number: LB-… for orders, TOP-… for top-ups
  metadata: Record<string, string>;
  amountPhp: number;
  itemName: string;
  description: string;
  successUrl: string;
  cancelUrl: string;
  email?: string;
}): Promise<{ id: string; url: string } | null> {
  const res = await fetch(`${API}/checkout_sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify({
      data: {
        attributes: {
          line_items: [
            {
              name: input.itemName,
              amount: input.amountPhp * 100, // centavos
              currency: "PHP",
              quantity: 1,
              description: input.description.slice(0, 255),
            },
          ],
          payment_method_types: methods(),
          reference_number: input.code,
          description: input.description,
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          send_email_receipt: Boolean(input.email),
          show_line_items: true,
          metadata: { ...input.metadata, code: input.code },
          ...(input.email ? { billing: { email: input.email } } : {}),
        },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("PayMongo checkout error", res.status, await res.text());
    return null;
  }
  const json = await res.json();
  const id = json?.data?.id as string | undefined;
  const url = json?.data?.attributes?.checkout_url as string | undefined;
  return id && url ? { id, url } : null;
}

/**
 * Verifies the Paymongo-Signature header: "t=<ts>,te=<test sig>,li=<live sig>".
 * Signature = HMAC-SHA256(webhookSecret, `${t}.${rawBody}`) as hex.
 */
export function verifyWebhookSignature(rawBody: string, header: string | null, livemode: boolean): boolean {
  const secret = process.env.PAYMONGO_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts: Record<string, string> = {};
  for (const piece of header.split(",")) {
    const i = piece.indexOf("=");
    if (i > 0) parts[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
  }
  const t = parts.t;
  const given = livemode ? parts.li : parts.te;
  if (!t || !given) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(given, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
