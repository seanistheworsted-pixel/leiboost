"use client";

import { useState } from "react";
import Link from "next/link";

export default function CheckoutForm({ slug, price, placeholder }: { slug: string; price: number; placeholder: string }) {
  const [target, setTarget] = useState("");
  const [contact, setContact] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    const website = (new FormData(e.currentTarget).get("website") as string) || ""; // honeypot
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageSlug: slug, targetUrl: target, contact, website }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.paymentUrl) {
        setErr(json.error ?? "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      window.location.href = json.paymentUrl;
    } catch {
      setErr("Network error. Please check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      <label className="block">
        <span className="text-sm font-medium">Link to your profile or post</span>
        <input
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
          inputMode="url"
          autoComplete="off"
          placeholder={placeholder}
          className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-neutral-900"
        />
        <span className="mt-1 block text-xs text-neutral-500">Your account must be public until delivery is complete.</span>
      </label>

      <label className="block">
        <span className="text-sm font-medium">Email or mobile number</span>
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          required
          autoComplete="email"
          placeholder="you@email.com or 09XX XXX XXXX"
          className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-neutral-900"
        />
        <span className="mt-1 block text-xs text-neutral-500">Only used to contact you about this order.</span>
      </label>

      {/* Honeypot: hidden from people, bots fill it in */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <label className="flex items-start gap-2 text-sm text-neutral-600">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required className="mt-1" />
        <span>
          I agree to the <Link href="/terms" className="underline" target="_blank">Terms</Link> and{" "}
          <Link href="/refund" className="underline" target="_blank">Refund &amp; Refill Policy</Link>.
        </span>
      </label>

      {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}

      <button
        disabled={busy || !agree}
        className="w-full rounded-lg bg-neutral-900 py-3 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy ? "Redirecting to payment…" : `Pay ₱${price.toLocaleString("en-PH")}`}
      </button>
      <p className="text-center text-xs text-neutral-500">
        GCash · Maya · QR Ph · Card — secured by PayMongo.<br />
        We will never ask for your password or OTP.
      </p>
    </form>
  );
}
