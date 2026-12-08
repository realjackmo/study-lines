"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

export type InviteState = { error?: string; ok?: string; link?: string } | undefined;

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

/**
 * Creates an account for a new person and either emails them an invitation (Supabase sends it)
 * or returns a one-time link the admin can pass on themselves. Either way the link lands on
 * /auth/confirm, then /auth/set-password. New accounts are always employees.
 */
export async function invitePerson(_: InviteState, fd: FormData): Promise<InviteState> {
  await requireAdmin(); // the service-role client below bypasses RLS, so check first
  const email = clean(fd.get("email"), 200).toLowerCase();
  const meta = {
    first_name: clean(fd.get("first_name"), 60),
    last_name: clean(fd.get("last_name"), 60),
    department: clean(fd.get("department"), 80),
    position: clean(fd.get("position"), 80),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a work email like name@company.com." };
  if (!meta.first_name) return { error: "Enter a first name." };

  const admin = createAdminClient();
  const site = env.siteUrl();

  if (fd.get("mode") === "link") {
    const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email, options: { data: meta } });
    if (error) return { error: describe(error.message) };
    revalidatePath("/admin/people");
    const link = `${site}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=invite`;
    return { ok: `Account created for ${email}. Send them this one-time link; it expires in 24 hours.`, link };
  }

  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: meta,
    redirectTo: `${site}/auth/set-password`,
  });
  if (error) return { error: describe(error.message) };
  revalidatePath("/admin/people");
  return { ok: `Invitation sent to ${email}.` };
}

function describe(msg: string) {
  if (/already (been )?registered|already exists/i.test(msg)) return "Someone with that email already has an account.";
  if (/rate limit/i.test(msg))
    return "Supabase’s email limit was reached. Choose “Give me a link instead”, or set up custom SMTP (see README).";
  return `The invitation couldn’t be created: ${msg}`;
}

export async function setRole(fd: FormData) {
  const me = await requireAdmin();
  const id = clean(fd.get("id"), 64);
  const role = fd.get("role") === "admin" ? "admin" : "employee";
  if (!id || id === me.id) return; // admins can't demote themselves and lock everyone out
  const admin = createAdminClient();
  await admin.from("profiles").update({ role }).eq("id", id);
  revalidatePath("/admin/people");
}
