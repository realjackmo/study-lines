"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { createClient as createBareClient } from "@supabase/supabase-js";
import { env, PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";
import { emailProblem } from "@/lib/email";

// `email` is echoed back so the form keeps it after a failed attempt (React resets forms on submit).
export type FormState = { error?: string; ok?: string; email?: string } | undefined;

/** A Supabase client with no cookies, for calls that must not touch the visitor's own session. */
function bareClient(flowType: "implicit" | "pkce" = "pkce") {
  return createBareClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, {
    auth: { flowType, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const bad = emailProblem(email);
  if (bad) return { error: bad, email };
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
  const bad = emailProblem(email);
  if (bad) return { error: bad, email };
  // Implicit flow: the email link carries the session itself (read by /auth/callback), so it works
  // in any browser or on another device. The default PKCE flow only works in the browser that asked.
  const { error } = await bareClient("implicit").auth.resetPasswordForEmail(email, {
    redirectTo: `${env.siteUrl()}/auth/callback`,
  });
  // Supabase answers the same whether or not the account exists, so the form can't be used to
  // discover emails. An error here means the email really wasn't sent.
  if (error) {
    if (error.status === 429 || error.code === "over_email_send_rate_limit")
      return { error: "Too many reset emails in a short time. Wait a minute, then try again.", email };
    return { error: "The email couldn’t be sent. Try again in a moment.", email };
  }
  return { ok: "sent", email };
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
  redirect("/home");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const current = String(fd.get("current") ?? "");
  const password = String(fd.get("password") ?? "");
  const again = String(fd.get("again") ?? "");
  if (!current) return { error: "Enter your current password." };
  if (password.length < 10) return { error: "Use at least 10 characters for the new password." };
  if (password !== again) return { error: "The two new passwords don’t match." };
  if (password === current) return { error: "Choose a new password that’s different from your current one." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  if (!email) redirect("/login");

  // Check the current password on a separate client, so the visitor's own session is untouched,
  // then end the extra session that check created.
  const check = bareClient();
  const { error: wrong } = await check.auth.signInWithPassword({ email, password: current });
  if (wrong) {
    if (wrong.code === "invalid_credentials")
      return { error: "Your current password isn’t right. Try again, or reset it by email." };
    return { error: "We couldn’t check your password. Try again in a moment." };
  }
  await check.auth.signOut({ scope: "local" });

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password you haven’t used here before." };
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
    return { error: "Your password couldn’t be saved. Try again." };
  }
  return { ok: "Password changed. Use it next time you sign in." };
}
