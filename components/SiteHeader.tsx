import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { getCustomer, getBalance } from "@/lib/auth";
import { peso } from "@/lib/site";

export default async function SiteHeader() {
  const customer = await getCustomer().catch(() => null);
  const balance = customer ? await getBalance(customer.id).catch(() => 0) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="text-base font-semibold tracking-tight">{SITE_NAME}</Link>
        <nav className="flex items-center gap-4 text-sm text-neutral-600 sm:gap-5">
          <Link href="/#packages" className="hidden hover:text-neutral-900 sm:inline">Services</Link>
          <Link href="/track" className="hidden hover:text-neutral-900 sm:inline">Track order</Link>
          {customer ? (
            <>
              <Link href="/account/funds" className="rounded-full border border-neutral-300 px-3 py-1 font-medium text-neutral-900 hover:border-neutral-900">
                {peso(balance)}
              </Link>
              <Link href="/account" className="hover:text-neutral-900">Account</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-neutral-900">Log in</Link>
              <Link href="/signup" className="rounded-full bg-neutral-900 px-3.5 py-1.5 font-medium text-white hover:bg-neutral-700">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
