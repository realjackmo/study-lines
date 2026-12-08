import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getPeople } from "@/lib/data";
import { day } from "@/lib/progress";
import { InviteForm } from "./invite-form";
import { setRole } from "./actions";
import { PasswordLink } from "./password-link";

export const metadata: Metadata = { title: "People · Study Lines" };

export default function PeoplePage() {
  return (
    <section className="wrap adm">
      <Suspense fallback={<div className="load">Opening People…</div>}>
        <People />
      </Suspense>
    </section>
  );
}

async function People() {
  const me = await requireAdmin();
  const people = await getPeople();
  return (
    <>
      <div className="lib-h">
        <div>
          <h1>People</h1>
          <p>Everyone with an account. Invite new people here, or make a one-time password link for anyone who’s locked out. Per-person results and statistics come in phase 2.</p>
        </div>
        <div className="stats">
          <div>
            <b>{people.length}</b>
            <span>people</span>
          </div>
          <div>
            <b>{people.filter((p) => p.role === "admin").length}</b>
            <span>admins</span>
          </div>
        </div>
      </div>
      <InviteForm />
      <div className="scroll">
        <table className="tb">
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Position</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td>
                  <b>{`${p.first_name} ${p.last_name}`.trim() || "—"}</b>
                  {p.id === me.id && <span className="mute"> (you)</span>}
                </td>
                <td>{p.department || "—"}</td>
                <td>{p.position || "—"}</td>
                <td>{p.email}</td>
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
                <td>{day(p.created_at)}</td>
                <td>
                  <PasswordLink id={p.id} name={`${p.first_name} ${p.last_name}`.trim() || p.email} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
