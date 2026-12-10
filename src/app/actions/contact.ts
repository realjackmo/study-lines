"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TEAM_SIZES, workEmailProblem } from "@/lib/email";
import { mailEnabled, newRequestEmail, sendMail, thankYouEmail, type ContactRequest } from "@/lib/mail";
import { CONTACT_EMAIL } from "@/components/site-footer";

export type ContactState =
  | { ok: true; firstName: string; email: string; company: string }
  | { ok?: false; error?: string; field?: "firstName" | "lastName" | "email" | "company" | "teamSize" }
  | undefined;

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/** The landing page's contact pop-up. Saves the request, then emails a thank-you and a note to us. */
export async function sendContactRequest(_: ContactState, fd: FormData): Promise<ContactState> {
  // A field people can't see. Bots fill it in; pretend it worked.
  if (clean(fd.get("website"), 200)) return { ok: true, firstName: "", email: "", company: "" };

  const r: ContactRequest = {
    firstName: clean(fd.get("firstName"), 80),
    lastName: clean(fd.get("lastName"), 80),
    email: clean(fd.get("email"), 200).toLowerCase(),
    company: clean(fd.get("company"), 120),
    teamSize: clean(fd.get("teamSize"), 10),
  };
  if (!r.firstName) return { error: "Enter your first name.", field: "firstName" };
  if (!r.lastName) return { error: "Enter your last name.", field: "lastName" };
  const bad = workEmailProblem(r.email);
  if (bad) return { error: bad, field: "email" };
  if (!r.company) return { error: "Enter your company’s name.", field: "company" };
  if (!(TEAM_SIZES as readonly string[]).includes(r.teamSize))
    return { error: "Choose how many people work there.", field: "teamSize" };

  const supabase = await createClient();
  const { error } = await supabase.from("contact_requests").insert({
    first_name: r.firstName,
    last_name: r.lastName,
    email: r.email,
    company: r.company,
    team_size: r.teamSize,
  });
  if (error) {
    console.error("contact: insert failed", error.code, error.message);
    // Until the contact_requests migration has run, keep the request in dev_settings so it isn't lost.
    const missingTable = error.code === "PGRST205" || error.code === "42P01";
    const kept =
      missingTable &&
      !(
        await createAdminClient()
          .from("dev_settings")
          .insert({ key: `contact_request:${new Date().toISOString()}:${r.email}`, value: r })
      ).error;
    if (!kept) return { error: `Your request couldn’t be sent. Try again, or email us at ${CONTACT_EMAIL}.` };
  }

  if (mailEnabled()) {
    after(async () => {
      const shown = { ...r, teamSize: r.teamSize.replace("-", "–") };
      const thanks = thankYouEmail(shown);
      const sent = await sendMail({ to: r.email, ...thanks });
      await sendMail({ to: CONTACT_EMAIL, replyTo: r.email, ...newRequestEmail(shown) });
      if (sent) {
        await createAdminClient()
          .from("contact_requests")
          .update({ email_sent: true })
          .eq("email", r.email)
          .eq("email_sent", false);
      }
    });
  }
  return { ok: true, firstName: r.firstName, email: r.email, company: r.company };
}
