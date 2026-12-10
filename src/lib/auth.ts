import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export type Me = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  department: string;
  position: string;
  role: Role;
  /** Email from the verified session token (profiles.email can be edited by admins). */
  authEmail: string;
};

// Why the last getMe() in this request found no user, for the sign-in page to show.
export const lastFailure = cache(() => ({ reason: "" }));

/**
 * The signed-in user and their profile, or null. Verifies the session JWT, then reads the role from
 * public.profiles (never from user metadata). Cached for the duration of one request.
 */
export const getMe = cache(async (): Promise<Me | null> => {
  // Supabase reads the current time while checking the session. Mark this as request-time work
  // first, or Cache Components' prefetching rejects the time read ("Date.now() while prerendering").
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) {
    if (error) {
      console.error("[auth] session check failed:", error.name, error.message);
      lastFailure().reason = `session: ${error.name} ${error.message}`.slice(0, 200);
    }
    return null;
  }
  const { data: p, error: pe } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name, department, position, role")
    .eq("id", uid)
    .maybeSingle();
  if (!p) {
    console.error("[auth] no profile for signed-in user", uid, pe?.message ?? "");
    lastFailure().reason = `profile: ${pe?.message ?? "not found"}`.slice(0, 200);
    return null;
  }
  return {
    id: p.id,
    email: p.email,
    firstName: p.first_name,
    lastName: p.last_name,
    department: p.department,
    position: p.position,
    role: p.role,
    authEmail: String(data.claims.email ?? "").toLowerCase(),
  };
});

export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) {
    const reason = lastFailure().reason;
    redirect(reason ? `/login?reason=${encodeURIComponent(reason)}` : "/login");
  }
  return me;
}

export async function requireAdmin(): Promise<Me> {
  const me = await requireMe();
  if (me.role !== "admin") redirect("/dashboard");
  return me;
}

/** "Jack" from the profile, else from the email address. */
export function firstName(me: Me) {
  if (me.firstName) return me.firstName;
  const l = me.email.split("@")[0].split(/[._-]/)[0];
  return l ? l[0].toUpperCase() + l.slice(1) : "there";
}

/** Only allow same-site relative redirects after sign-in. Empty, unsafe or "/" means the start page. */
export function safeNext(v: unknown) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") && s !== "/" ? s : "/home";
}

/** Where a signed-in person starts: admins on the admin dashboard, everyone else on theirs. */
export const startPage = (role: string | null | undefined) => (role === "admin" ? "/admin" : "/dashboard");
