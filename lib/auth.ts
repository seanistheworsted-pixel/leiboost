import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { db } from "@/lib/supabase";

/** Supabase client bound to the visitor's auth cookies (anon key — used ONLY for auth). */
export async function authClient() {
  const store = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there; proxy.ts refreshes them.
        }
      },
    },
  });
}

export type Customer = { id: string; email: string; full_name: string | null; is_blocked: boolean };

/** The signed-in customer, verified with Supabase Auth (cached per request). */
export const getCustomer = cache(async (): Promise<Customer | null> => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return null;
  const supabase = await authClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await db()
    .from("profiles")
    .select("id, email, full_name, is_blocked")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile) return profile as Customer;
  // Trigger may not have run (e.g. user created before schema); create it now.
  const fresh = { id: data.user.id, email: data.user.email ?? "", full_name: (data.user.user_metadata?.full_name as string) ?? null };
  await db().from("profiles").upsert(fresh, { onConflict: "id" });
  return { ...fresh, is_blocked: false };
});

export async function requireCustomer(next = "/account"): Promise<Customer> {
  const c = await getCustomer();
  if (!c) redirect(`/login?next=${encodeURIComponent(next)}`);
  return c;
}

/** Wallet balance in pesos = sum of the ledger. */
export async function getBalance(userId: string): Promise<number> {
  const { data } = await db().from("wallet_balances").select("balance").eq("user_id", userId).maybeSingle();
  return data?.balance ?? 0;
}

/** Only allow redirects back into this site. */
export function safeNext(next: unknown, fallback = "/account") {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}
