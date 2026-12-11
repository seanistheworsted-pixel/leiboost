import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import CheckoutForm from "@/components/CheckoutForm";
import { peso, num } from "@/lib/site";
import { PLATFORM_HINT } from "@/lib/validate";
import { getCustomer, getBalance } from "@/lib/auth";
import { placeWalletOrder } from "@/app/account/actions";
import { Alert } from "@/components/AuthCard";

export const dynamic = "force-dynamic";

type Row = {
  slug: string; name: string; qty: number; price_php: number;
  delivery_note: string; refill_days: number; description: string | null;
  platforms: { slug: string; name: string } | null;
};

const ERRORS: Record<string, string> = {
  link: "Please paste a valid link for this platform.",
  funds: "Your balance isn't enough for this order.",
  blocked: "Your account is on hold. Please contact support.",
  package: "This package is no longer available.",
  failed: "Couldn't place the order. Please try again.",
};

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; target?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { data } = await db()
    .from("packages")
    .select("slug, name, qty, price_php, delivery_note, refill_days, description, platforms(slug, name)")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  const pkg = data as Row | null;
  if (!pkg || !pkg.platforms) notFound();

  const customer = await getCustomer();
  const balance = customer ? await getBalance(customer.id) : 0;
  const shortfall = Math.max(0, pkg.price_php - balance);
  const placeholder = PLATFORM_HINT[pkg.platforms.slug] ?? "https://";
  const here = `/checkout/${pkg.slug}`;

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <Link href="/#packages" className="text-sm text-neutral-500 hover:text-neutral-900">← All services</Link>
      <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6">
        <p className="text-sm text-neutral-500">{pkg.platforms.name}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{num(pkg.qty)} {pkg.name}</h1>
        <p className="mt-2 text-lg">{peso(pkg.price_php)}</p>
        <ul className="mt-3 space-y-1 text-sm text-neutral-500">
          <li>{pkg.delivery_note}</li>
          <li>{pkg.refill_days > 0 ? `${pkg.refill_days}-day refill guarantee` : "No refill on this package"}</li>
        </ul>
        {pkg.description && <p className="mt-3 text-sm text-neutral-600">{pkg.description}</p>}

        {customer ? (
          <form action={placeWalletOrder} className="mt-8 space-y-5">
            <input type="hidden" name="slug" value={pkg.slug} />
            {sp.error && <Alert>{ERRORS[sp.error] ?? ERRORS.failed}</Alert>}
            <label className="block">
              <span className="text-sm font-medium">Link to your profile or post</span>
              <input name="target" required inputMode="url" autoComplete="off" defaultValue={sp.target ?? ""} placeholder={placeholder}
                     className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-neutral-900" />
              <span className="mt-1 block text-xs text-neutral-500">Your account must be public until delivery is complete.</span>
            </label>
            <div className="flex items-center justify-between rounded-lg bg-neutral-50 px-4 py-3 text-sm">
              <span className="text-neutral-600">Wallet balance</span>
              <span className="font-medium">{peso(balance)}</span>
            </div>
            {shortfall > 0 ? (
              <Link href={`/account/funds?amount=${shortfall}&next=${encodeURIComponent(here)}`}
                    className="block w-full rounded-lg bg-neutral-900 py-3 text-center text-sm font-medium text-white hover:bg-neutral-700">
                Add {peso(shortfall)} to continue
              </Link>
            ) : (
              <button className="w-full rounded-lg bg-neutral-900 py-3 text-sm font-medium text-white hover:bg-neutral-700">
                Pay {peso(pkg.price_php)} from wallet
              </button>
            )}
            <p className="text-center text-xs text-neutral-500">
              By ordering you agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/refund" className="underline">Refund &amp; Refill Policy</Link>.
              We never ask for your password or OTP.
            </p>
          </form>
        ) : (
          <>
            <CheckoutForm slug={pkg.slug} price={pkg.price_php} placeholder={placeholder} />
            <p className="mt-6 border-t border-neutral-100 pt-4 text-center text-sm text-neutral-600">
              Order often? <Link href={`/login?next=${encodeURIComponent(here)}`} className="font-medium underline">Log in</Link> or{" "}
              <Link href={`/signup?next=${encodeURIComponent(here)}`} className="font-medium underline">create an account</Link> to pay from your wallet and get refills.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
