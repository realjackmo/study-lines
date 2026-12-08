import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminHeader } from "@/components/admin-header";
import { requireAdmin } from "@/lib/auth";
import { getTeamData, hasExam } from "@/lib/admin-data";
import { ensureStarterCourses } from "@/lib/data";
import { started } from "@/lib/progress";
import { lineStyle } from "@/lib/types";

export const metadata: Metadata = { title: "Admin · Study Lines" };

export default function AdminPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening the dashboard…</div>}>
        <Admin />
      </Suspense>
    </section>
  );
}

async function Admin() {
  const me = await requireAdmin();
  await ensureStarterCourses(me);
  const { courses, stations, progress } = await getTeamData();
  const exams = await hasExam(courses.map((c) => c.id));
  return (
    <>
      <AdminHeader on="courses" />
      <div className="acts" style={{ marginBottom: 14 }}>
        <Link className="btn c" href="/admin/courses/new">
          New course
        </Link>
      </div>
      {courses.length ? (
        <div className="scroll">
          <table className="tb">
            <thead>
              <tr>
                <th>Course</th>
                <th>Status</th>
                <th className="n">Lessons written</th>
                <th className="n">Exam</th>
                <th className="n">Started</th>
                <th className="n">Completed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => {
                const st = stations.get(c.id) ?? [];
                let s = 0, d = 0;
                for (const p of progress.values()) {
                  const cp = p.get(c.id);
                  if (started(cp)) s++;
                  if (cp?.exam?.passed) d++;
                }
                return (
                  <tr key={c.id} className="lc" style={lineStyle(c.color)}>
                    <td>
                      <span className="dotc" /> <Link href={`/courses/${c.id}`}>{c.title}</Link>
                    </td>
                    <td>
                      <span className={`sp ${c.status === "published" ? "pub" : "draft"}`}>
                        {c.status === "published" ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="n">
                      {st.filter((x) => x?.written).length} / {st.length}
                    </td>
                    <td className="n">{exams.has(c.id) ? "Ready" : "Not yet"}</td>
                    <td className="n">{s}</td>
                    <td className="n">{d}</td>
                    <td className="n">
                      <Link href={`/courses/${c.id}/edit`}>Edit</Link> · <Link href={`/courses/${c.id}/log`}>Change log</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <p>No courses yet.</p>
          <Link className="btn c" href="/admin/courses/new">
            Create the first course
          </Link>
        </div>
      )}
    </>
  );
}
