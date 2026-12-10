import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";

const TYPES: EmailOtpType[] = ["invite", "recovery", "signup", "magiclink", "email", "email_change"];

/**
 * Landing point for links in Supabase emails (invite, password reset). The email templates must
 * point here, see README → "Email templates". Verifies the one-time token, which signs the user in,
 * then sends them on (invites and resets go to /auth/set-password).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const fallback = type === "invite" || type === "recovery" ? "/auth/set-password" : "/home";
  const next = safeNext(url.searchParams.get("next") ?? fallback);

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type && TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  const to = url.clone();
  to.search = "";
  if (ok) {
    to.pathname = next;
  } else {
    to.pathname = "/login";
    to.searchParams.set("error", "link");
  }
  return NextResponse.redirect(to);
}
