import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { cleanTarget, cleanContact } from "../lib/validate.ts";
import { makeOrderCode, makeTopupCode, CODE_PATTERN, TOPUP_PATTERN, normalizeCode } from "../lib/orderCode.ts";
import { refillEligible } from "../lib/refill.ts";

process.env.PAYMONGO_WEBHOOK_SECRET = "whsk_test_secret";
const { verifyWebhookSignature } = await import("../lib/paymongo.ts");
const { mapProviderStatus, refundFor } = await import("../lib/upstream.ts");

test("links", () => {
  assert.equal(cleanTarget("tiktok", "tiktok.com/@juan"), "https://tiktok.com/@juan");
  assert.equal(cleanTarget("tiktok", "https://vm.tiktok.com/ZSabc/"), "https://vm.tiktok.com/ZSabc/");
  assert.equal(cleanTarget("tiktok", "https://www.instagram.com/juan"), null);
  assert.equal(cleanTarget("tiktok", "https://tiktok.com.evil.com/@juan"), null);
  assert.equal(cleanTarget("tiktok", "https://eviltiktok.com/@juan"), null);
  assert.equal(cleanTarget("instagram", "https://www.instagram.com/"), null);
  assert.ok(cleanTarget("facebook", "https://web.facebook.com/mypage"));
  assert.ok(cleanTarget("facebook", "https://fb.watch/abc"));
  assert.ok(cleanTarget("youtube", "https://youtu.be/xyz"));
  assert.ok(cleanTarget("telegram", "t.me/mychannel"));
  assert.equal(cleanTarget("telegram", "javascript:alert(1)"), null);
  assert.equal(cleanTarget("tiktok", "https://user:pw@tiktok.com/@x"), null);
});

test("contacts", () => {
  assert.equal(cleanContact("0917 123 4567"), "+639171234567");
  assert.equal(cleanContact("+63 917-123-4567"), "+639171234567");
  assert.equal(cleanContact("Juan@Mail.com"), "juan@mail.com");
  assert.equal(cleanContact("12345"), null);
  assert.equal(cleanContact("juan@mail"), null);
});

test("order codes", () => {
  for (let i = 0; i < 1000; i++) {
    assert.match(makeOrderCode(), CODE_PATTERN);
    assert.match(makeTopupCode(), TOPUP_PATTERN);
  }
  assert.equal(normalizeCode(" lb-k7qm-3fa2 "), "LB-K7QM-3FA2");
  assert.equal(CODE_PATTERN.test("LB-K7QM-3FA0"), false);
  assert.equal(CODE_PATTERN.test(makeTopupCode()), false);
});

test("webhook signature", () => {
  const body = JSON.stringify({ data: { attributes: { type: "checkout_session.payment.paid", livemode: false } } });
  const t = "1700000000";
  const sig = crypto.createHmac("sha256", "whsk_test_secret").update(`${t}.${body}`).digest("hex");
  assert.equal(verifyWebhookSignature(body, `t=${t},te=${sig},li=`, false), true);
  assert.equal(verifyWebhookSignature(body, `t=${t},te=${sig},li=`, true), false); // live needs li
  assert.equal(verifyWebhookSignature(body, `t=${t},te=,li=${sig}`, true), true);
  assert.equal(verifyWebhookSignature(body + " ", `t=${t},te=${sig},li=`, false), false);
  assert.equal(verifyWebhookSignature(body, `t=${t},te=deadbeef,li=`, false), false);
  assert.equal(verifyWebhookSignature(body, null, false), false);
});

test("provider status mapping", () => {
  assert.equal(mapProviderStatus("Completed"), "completed");
  assert.equal(mapProviderStatus("Partial"), "partial");
  assert.equal(mapProviderStatus("Canceled"), "cancelled");
  assert.equal(mapProviderStatus("In progress"), null);
  assert.equal(mapProviderStatus("Pending"), null);
  assert.equal(mapProviderStatus(undefined), null);
});

test("refund amounts", () => {
  assert.equal(refundFor(269, 1000, 1000, 0), 269);       // cancelled: full
  assert.equal(refundFor(269, 1000, 250, 0), 67);         // partial: floor(269*250/1000)
  assert.equal(refundFor(269, 1000, 250, 250), 19);       // capped by what's left
  assert.equal(refundFor(269, 1000, 0, 0), 0);
  assert.equal(refundFor(269, 1000, 5000, 0), 269);       // remains > qty clamps
  assert.equal(refundFor(269, 1000, -5, 0), 0);
});

test("refill window", () => {
  const now = Date.parse("2026-12-11T00:00:00Z");
  const done = "2026-11-20T00:00:00Z";
  assert.equal(refillEligible("completed", done, 30, now), true);
  assert.equal(refillEligible("completed", done, 15, now), false);
  assert.equal(refillEligible("partial", done, 30, now), false);
  assert.equal(refillEligible("completed", null, 30, now), false);
  assert.equal(refillEligible("completed", done, 0, now), false);
});
