import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminHeader } from "@/components/admin-header";
import { requireAdmin } from "@/lib/auth";
import { getTeamData, personStats } from "@/lib/admin-data";
import { day } from "@/lib/progress";
import { InviteForm } from "./invite-form";
import { setRole } from "./actions";
import { PasswordLink } from "./password-link";

export const metadata: Metadata = { title: "People · Study Lines" };

export default function PeoplePage({ searchParams }: PageProps<"/admin/people">) {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening People…</div>}>
        <People searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function People({ searchParams }: { searchParams: PageProps<"/admin/people">["searchParams"] }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().toLowerCase();
  const dep = String(sp.dep ?? "");
  const { people, progress } = await getTeamData();
  const deps = [...new Set(people.map((p) => p.department).filter(Boolean))].sort();
  const shown = people.filter(
    (p) =>
      (!dep || p.department === dep) &&
      (!q || `${p.first_name} ${p.last_name} ${p.email} ${p.position}`.toLowerCase().includes(q)),
  );
  return (
    <>
      <AdminHeader on="people" />
      <InviteForm />
      <form className="ptools" role="search">
        <input className="fi" name="q" defaultValue={q} placeholder="Search name, email or position" aria-label="Search people" />
        <select className="fi" name="dep" defaultValue={dep} aria-label="Department">
          <option value="">All departments</option>
          {deps.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <button className="btn gh">Filter</button>
        {(q || dep) && <Link href="/admin/people">Clear</Link>}
      </form>
      <div className="scroll">
        <table className="tb">
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Position</th>
              <th>Role</th>
              <th className="n">Courses done</th>
              <th className="n">Stations passed</th>
              <th className="n">Avg score</th>
              <th className="n">Joined</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const st = personStats(progress.get(p.id));
              const name = `${p.first_name} ${p.last_name}`.trim() || p.email;
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/people/${p.id}`}>{name}</Link>
                    {p.id === me.id && <span className="mute"> (you)</span>}
                    <div className="mute sm">{p.email}</div>
                  </td>
                  <td>{p.department || "—"}</td>
                  <td>{p.position || "—"}</td>
                  <td>
                    {p.id === me.id ? (
                      "Admin"
                    ) : (
                      <form action={setRole} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="role" value={p.role === "admin" ? "employee" : "admin"} />
                        <span>{p.role === "admin" ? "Admin" : "Employee"}</span>
                        <button className="link" type="submit">
                          {p.role === "admin" ? "Make employee" : "Make admin"}
                        </button>
                      </form>
                    )}
                  </td>
                  <td className="n">{st.done}</td>
                  <td className="n">{st.passed}</td>
                  <td className="n">{st.avg === null ? "—" : `${st.avg}%`}</td>
                  <td className="n">{day(p.created_at)}</td>
                  <td>
                    <PasswordLink id={p.id} name={name} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!shown.length && <p className="mute">No one matches that search.</p>}
    </>
  );
}
