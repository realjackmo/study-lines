import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminHeader } from "@/components/admin-header";
import { DevNav, Dot } from "@/components/dev/dev-nav";
import { requireDeveloper } from "@/lib/dev";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingUrl, mailEnabled } from "@/lib/mail";

export const metadata: Metadata = { title: "Requests · Dev · Briefed" };

export default function RequestsPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening requests…</div>}>
        <Requests />
      </Suspense>
    </section>
  );
}

type Row = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  company: string;
  team_size: string;
  email_sent: boolean;
  created_at: string;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

async function Requests() {
  await requireDeveloper();
  const { data, error } = await createAdminClient()
    .from("contact_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  // Requests kept in dev_settings while the contact_requests table didn't exist yet.
  const { data: held } = await createAdminClient().from("dev_settings").select("key, value").like("key", "contact_request:%");
  const early: Row[] = (held ?? []).map((h, i) => {
    const v = h.value as { firstName: string; lastName: string; email: string; company: string; teamSize: string };
    return {
      id: -1 - i,
      first_name: v.firstName,
      last_name: v.lastName,
      email: v.email,
      company: v.company,
      team_size: v.teamSize,
      email_sent: false,
      created_at: String(h.key).split(":").slice(1, -1).join(":"),
    };
  });
  const rows = [...((data ?? []) as Row[]), ...early].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const mail = mailEnabled();
  const booking = !!process.env.BOOKING_URL;
  return (
    <>
      <AdminHeader on="dev" />
      <DevNav
        on="requests"
        status={
          <>
            <Dot ok={mail} /> {mail ? "Thank-you emails on" : "Thank-you emails off: add RESEND_API_KEY"} ·{" "}
            <Dot ok={booking} /> {booking ? "Booking link set" : "No booking link: add BOOKING_URL"}
          </>
        }
      />
      <h2 style={{ margin: "24px 0 6px" }}>Contact requests</h2>
      <p className="mute" style={{ margin: "0 0 16px" }}>
        From the landing page pop-up. Newest first. Replies go to the work email. Schedule a meeting points to{" "}
        <code>{bookingUrl().slice(0, 60)}</code>.
      </p>
      {error && (
        <p className="warn" role="alert">
          The contact requests table isn’t set up yet ({error.message}). Run
          supabase/migrations/20261212000000_contact_requests.sql in Supabase. Requests sent meanwhile are kept and
          listed below.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mute">No requests yet.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="grades">
            <thead>
              <tr>
                <th>When</th>
                <th>Name</th>
                <th>Work email</th>
                <th>Company</th>
                <th>People</th>
                <th>Email sent</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{when(r.created_at)}</td>
                  <td>
                    {r.first_name} {r.last_name}
                  </td>
                  <td>
                    <a href={`mailto:${r.email}`}>{r.email}</a>
                  </td>
                  <td>{r.company}</td>
                  <td>{r.team_size.replace("-", "–")}</td>
                  <td>{r.email_sent ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
