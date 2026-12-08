import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminHeader } from "@/components/admin-header";
import { requireAdmin } from "@/lib/auth";
import { getTeamData } from "@/lib/admin-data";
import { passedCount, started } from "@/lib/progress";

export const metadata: Metadata = { title: "Team progress · Study Lines" };

export default function TeamPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening team progress…</div>}>
        <Team />
      </Suspense>
    </section>
  );
}

async function Team() {
  await requireAdmin();
  const { people, courses, stations, progress } = await getTeamData();
  const learners = people.filter((p) => progress.has(p.id) || p.role === "employee");
  const cols = courses.filter(
    (c) => c.status === "published" || [...progress.values()].some((m) => started(m.get(c.id))),
  );
  return (
    <>
      <AdminHeader on="team" />
      {learners.length && cols.length ? (
        <>
          <div className="scroll">
            <table className="tb">
              <thead>
                <tr>
                  <th>Person</th>
                  {cols.map((c) => (
                    <th key={c.id} className="c">
                      {c.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {learners.map((p) => {
                  const P = progress.get(p.id);
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/admin/people/${p.id}`}>{`${p.first_name} ${p.last_name}`.trim() || p.email}</Link>
                        {p.department && <div className="mute sm">{p.department}</div>}
                      </td>
                      {cols.map((c) => {
                        const cp = P?.get(c.id);
                        if (!started(cp)) return <td key={c.id} className="c mute">—</td>;
                        if (cp!.exam?.passed)
                          return (
                            <td key={c.id} className="c cd">
                              Complete · {cp!.exam.best}/{cp!.exam.total}
                            </td>
                          );
                        const n = stations.get(c.id)?.length ?? 0;
                        return (
                          <td key={c.id} className="c">
                            {passedCount(n, cp!)}/{n} lessons
                            {cp!.exam ? ` · exam ${cp!.exam.best}/${cp!.exam.total}` : ""}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mute sm">
            “Lessons” counts station tests passed. A course is complete when its final exam is passed.
          </p>
        </>
      ) : (
        <div className="empty">
          <p>
            <b>No progress to show yet.</b> It appears here after people you invite answer their first station test.
          </p>
        </div>
      )}
    </>
  );
}
