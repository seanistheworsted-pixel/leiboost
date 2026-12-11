import { NextResponse } from "next/server";
import crypto from "crypto";
import { syncProviderOrders } from "@/lib/sync";

export const maxDuration = 60;

// Called on a schedule (Vercel Cron, or any external cron service) with
//   Authorization: Bearer <CRON_SECRET>
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const okAuth =
    !!secret && given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!okAuth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const result = await syncProviderOrders();
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error("sync failed", e);
    return NextResponse.json({ error: "sync failed" }, { status: 500 });
  }
}
