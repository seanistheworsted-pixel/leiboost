"use server";

import { redirect } from "next/navigation";
import { authClient, safeNext } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";

function back(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params).toString()}`);
}

export async function signUp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 80);
  const next = safeNext(formData.get("next"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) back("/signup", { error: "email", next });
  if (password.length < 8) back("/signup", { error: "short", next });

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) back("/signup", { error: "setup", next });
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    console.error("signUp failed", error.code, error.message);
    const known = ["user_already_exists", "over_email_send_rate_limit", "weak_password", "signup_disabled", "email_address_invalid"];
    back("/signup", { error: known.includes(error.code ?? "") ? error.code! : "failed", next });
  }
  // If email confirmation is ON, there's no session yet.
  if (!data.session) back("/login", { notice: "check-email", next });
  redirect(next);
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) back("/login", { error: "setup", next });
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back("/login", { error: error.code === "email_not_confirmed" ? "unconfirmed" : "invalid", next });
  redirect(next);
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const supabase = await authClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE_URL}/auth/confirm?next=/account/password`,
  });
  // Same message whether or not the email exists.
  back("/forgot-password", { sent: "1" });
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) back("/account/password", { error: "short" });
  const supabase = await authClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) back("/account/password", { error: "failed" });
  back("/account", { notice: "password" });
}
