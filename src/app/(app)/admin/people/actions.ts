"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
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
    redirectTo: `${site}/auth/callback`,
  });
  if (error) return { error: describe(error.message) };
  revalidatePath("/admin/people");
  return { ok: `Invitation sent to ${email}.` };
}

function describe(msg: string) {
  if (/already (been )?registered|already exists/i.test(msg)) return "Someone with that email already has an account.";
  if (/rate limit|not authorized/i.test(msg))
    return "Supabase can’t email this address until custom SMTP is set up (see README). Choose “Give me a link” instead.";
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

/**
 * A one-time link that signs the person in and asks for a new password. For when reset emails
 * can't be delivered (no custom SMTP yet) or someone is locked out.
 */
export async function passwordLink(id: string): Promise<{ link?: string; error?: string }> {
  await requireAdmin();
  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("email").eq("id", String(id).slice(0, 64)).maybeSingle();
  if (!p?.email) return { error: "That person wasn’t found." };
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: p.email });
  if (error) return { error: "The link couldn’t be created. Try again." };
  return {
    link: `${env.siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`,
  };
}

export type DetailsState = { error?: string; ok?: string } | undefined;

/** Edit a person's name, department and position. */
export async function updatePerson(_: DetailsState, fd: FormData): Promise<DetailsState> {
  await requireAdmin();
  const id = clean(fd.get("id"), 64);
  const row = {
    first_name: clean(fd.get("first_name"), 60),
    last_name: clean(fd.get("last_name"), 60),
    department: clean(fd.get("department"), 80),
    position: clean(fd.get("position"), 80),
  };
  if (!row.first_name) return { error: "Enter a first name." };
  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update(row).eq("id", id);
  if (error) return { error: "Those details couldn’t be saved. Try again." };
  revalidatePath("/admin", "layout");
  return { ok: "Saved." };
}

export type RecommendState = { error?: string; ok?: string } | undefined;

/** Recommends a published course to a person; it shows first on their home page until they finish it. */
export async function recommendCourse(_: RecommendState, fd: FormData): Promise<RecommendState> {
  const me = await requireAdmin();
  const userId = clean(fd.get("user_id"), 64);
  const courseId = clean(fd.get("course_id"), 64);
  const note = clean(fd.get("note"), 200);
  if (!courseId) return { error: "Choose a course to recommend." };
  const supabase = await createClient();
  const { data: course } = await supabase.from("courses").select("title, status").eq("id", courseId).maybeSingle();
  if (!course) return { error: "That course no longer exists." };
  if (course.status !== "published") return { error: "Publish the course first, then recommend it." };
  const by = `${me.firstName} ${me.lastName}`.trim() || me.email;
  const { error } = await supabase
    .from("course_recommendations")
    .upsert(
      { user_id: userId, course_id: courseId, note, recommended_by: me.id, recommended_by_name: by },
      { onConflict: "user_id,course_id" },
    );
  if (error) return { error: "The recommendation couldn’t be saved. Try again." };
  revalidatePath(`/admin/people/${userId}`);
  return { ok: `Recommended “${course.title}”.` };
}

export async function removeRecommendation(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const userId = clean(fd.get("user_id"), 64);
  if (!Number.isInteger(id)) return;
  const supabase = await createClient();
  await supabase.from("course_recommendations").delete().eq("id", id);
  revalidatePath(`/admin/people/${userId}`);
}
