import Link from "next/link";
import type { Metadata } from "next";
import { requireCustomer } from "@/lib/auth";
import { signOut } from "../auth-actions";
import { SUPPORT_URL, SUPPORT_LABEL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false } };

const NAV = [
  ["/account", "Overview"],
  ["/account/funds", "Add funds"],
  ["/account/orders", "Orders"],
  ["/account/tickets", "Support"],
  ["/account/password", "Password"],
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const c = await requireCustomer();
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[12rem_1fr]">
      <aside>
        <p className="truncate text-sm font-medium">{c.full_name || c.email}</p>
        <p className="truncate text-xs text-neutral-500">{c.email}</p>
        <nav className="mt-5 flex gap-1 overflow-x-auto text-sm md:flex-col">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-neutral-700 hover:bg-white hover:text-neutral-900">
              {label}
            </Link>
          ))}
          <form action={signOut}>
            <button className="w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-neutral-500 hover:bg-white hover:text-neutral-900">Log out</button>
          </form>
        </nav>
        {SUPPORT_URL && (
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="mt-6 hidden text-xs text-neutral-500 underline md:block">
            {SUPPORT_LABEL}
          </a>
        )}
      </aside>
      <div className="min-w-0">
        {c.is_blocked && (
          <p className="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Your account is on hold. Please open a support ticket.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
