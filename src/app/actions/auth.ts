"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { createClient as createBareClient } from "@supabase/supabase-js";
import { env, PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";

// `email` is echoed back so the form keeps it after a failed attempt (React resets forms on submit).
export type FormState = { error?: string; ok?: string; email?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!EMAIL.test(email)) return { error: "Enter an email address like name@company.com.", email };
  if (!password) return { error: "Enter your password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials")
      return { error: "That email and password don’t match. Try again, or reset your password.", email };
    if (error.code === "email_not_confirmed")
      return { error: "Open the invitation email first to set up your account.", email };
    return { error: "Sign-in didn’t work. Try again in a moment.", email };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim();
  if (!EMAIL.test(email)) return { error: "Enter an email address like name@company.com." };
  // Implicit flow: the email link carries the session itself (read by /auth/callback), so it works
  // in any browser or on another device. The default PKCE flow only works in the browser that asked.
  const supabase = createBareClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  // Same reply whether or not the account exists, so the form can't be used to discover emails.
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${env.siteUrl()}/auth/callback` });
  return { ok: "If that email has an account, a reset link is on its way. It expires in one hour." };
}

export async function setPassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  const again = String(fd.get("again") ?? "");
  if (password.length < 10) return { error: "Use at least 10 characters." };
  if (password !== again) return { error: "The two passwords don’t match." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { error: "This link has expired. Ask for a new one from the sign-in page." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password you haven’t used here before." };
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
    return { error: "Your password couldn’t be saved. Try again." };
  }
  redirect("/");
}
