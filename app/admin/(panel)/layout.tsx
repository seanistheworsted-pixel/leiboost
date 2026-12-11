import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/adminAuth";
import { db } from "@/lib/supabase";
import { logout } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { count: openTickets } = await db().from("tickets").select("id", { count: "exact", head: true }).eq("status", "open");
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-8 flex items-center justify-between border-b border-neutral-200 pb-4">
        <nav className="flex gap-5 text-sm font-medium">
          <Link href="/admin" className="hover:text-brand">Orders</Link>
          <Link href="/admin/users" className="hover:text-brand">Customers</Link>
          <Link href="/admin/tickets" className="hover:text-brand">Tickets{openTickets ? <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{openTickets}</span> : null}</Link>
          <Link href="/admin/packages" className="hover:text-brand">Packages</Link>
        </nav>
        <form action={logout}>
          <button className="text-sm text-neutral-500 hover:text-neutral-900">Sign out</button>
        </form>
      </div>
      {children}
    </div>
  );
}
