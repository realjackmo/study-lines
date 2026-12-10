import "server-only";
import { notFound } from "next/navigation";
import { requireAdmin, type Me } from "@/lib/auth";

// The Dev pages (prompts, evals, usage and cost) are for developers only, not every admin. The list
// comes from DEV_EMAILS (comma-separated) and is matched against the email in the verified session,
// not the editable profile.
const devEmails = () =>
  (process.env.DEV_EMAILS || "realjackmo@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const isDeveloper = (me: Me | null) => !!me && me.role === "admin" && devEmails().includes(me.authEmail);

/** For Dev pages and actions: other people get a plain 404, so the pages stay invisible. */
export async function requireDeveloper(): Promise<Me> {
  const me = await requireAdmin();
  if (!isDeveloper(me)) notFound();
  return me;
}
