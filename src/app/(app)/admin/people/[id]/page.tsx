import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getTeamData, personStats } from "@/lib/admin-data";
import { day, passedCount, started } from "@/lib/progress";
import { lineStyle } from "@/lib/types";
import { DetailsForm } from "./details-form";
import { RecommendForm } from "./recommend";
import { removeRecommendation } from "../actions";
import { createClient } from "@/lib/supabase/server";

export default function PersonPage({ params }: PageProps<"/admin/people/[id]">) {
  return (
    <Suspense fallback={<div className="load">Opening…</div>}>
      <Person params={params} />
    </Suspense>
  );
}

async function Person({ params }: { params: PageProps<"/admin/people/[id]">["params"] }) {
  const { id } = await params;
  await requireAdmin();
  const { people, courses, stations, progress } = await getTeamData();
  const p = people.find((x) => x.id === id);
  if (!p) notFound();
  const P = progress.get(p.id);
  const { data: recRows } = await (await createClient())
    .from("course_recommendations")
    .select("id, course_id, note, recommended_by_name, created_at")
    .eq("user_id", p.id)
    .order("created_at", { ascending: false });
  const recs = recRows ?? [];
  const st = personStats(P);
  const shown = courses.filter((c) => c.status === "published" || started(P?.get(c.id)));
  const begun = shown.filter((c) => started(P?.get(c.id)));
  const notYet = shown.filter((c) => !started(P?.get(c.id)));
  const name = `${p.first_name} ${p.last_name}`.trim() || p.email;

  return (
    <section className="wrap crs">
      <Link className="back" href="/admin/people">
        ← People
      </Link>
      <div className="crs-h">
        <span className="pill" style={{ background: "var(--ink)", color: "var(--bg)" }}>
          {p.department || "No department"}
        </span>
        <h1>{name}</h1>
        <p className="lead">
          {p.position || "No position set"} · {p.email} · {p.role === "admin" ? "Admin" : "Employee"}
        </p>
        <DetailsForm id={p.id} first_name={p.first_name} last_name={p.last_name} department={p.department} position={p.position} />
      </div>
      <div className="tiles">
        <div className="tile"><b>{st.done}</b><span>courses completed</span></div>
        <div className="tile"><b>{st.inprog}</b><span>in progress</span></div>
        <div className="tile"><b>{st.passed}</b><span>stations passed</span></div>
        <div className="tile"><b>{st.avg === null ? "—" : `${st.avg}%`}</b><span>average test score</span></div>
        <div className="tile"><b>{st.tries}</b><span>test attempts</span></div>
        <div className="tile">
          <b style={{ fontSize: 22, paddingTop: 6 }}>{st.last ? day(st.last) : "—"}</b>
          <span>last activity</span>
        </div>
      </div>
      <section className="rec-box">
        <div className="rec-h">
          <h2>Recommended courses</h2>
          <span className="mute sm">Shown first on {p.first_name || "their"}’s home page</span>
        </div>
        <RecommendForm
          userId={p.id}
          courses={courses
            .filter((c) => c.status === "published" && !recs.some((r) => r.course_id === c.id) && !P?.get(c.id)?.exam?.passed)
            .map((c) => ({ id: c.id, title: c.title }))}
        />
        {recs.map((r) => {
          const c = courses.find((x) => x.id === r.course_id);
          if (!c) return null;
          const cp = P?.get(c.id);
          const n = stations.get(c.id)?.length ?? 0;
          const state = cp?.exam?.passed ? "Finished" : started(cp) ? `${passedCount(n, cp!)} of ${n} stations passed` : "Not started";
          return (
            <div key={r.id} className="rec-item lc" style={lineStyle(c.color)}>
              <span className="dotc" />
              <div>
                <b>{c.title}</b>
                <span className="mute sm">
                  Recommended by {r.recommended_by_name || "an admin"} · {day(r.created_at)} · {state}
                  {c.status !== "published" && " · hidden until the course is published again"}
                  {r.note && <> · “{r.note}”</>}
                </span>
              </div>
              <form action={removeRecommendation}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="user_id" value={p.id} />
                <button className="btn gh sm-btn">Remove</button>
              </form>
            </div>
          );
        })}
        <p className="mute sm">
          Only published courses can be recommended. {p.first_name || "They"} sees the course and your note on the home page
          until the final exam is passed.
        </p>
      </section>

      <h2 style={{ fontSize: 24, marginTop: 8 }}>Courses</h2>
      {begun.length ? (
        begun.map((c) => {
          const cp = P!.get(c.id)!;
          const ls = stations.get(c.id) ?? [];
          const n = ls.length;
          const d = passedCount(n, cp);
          let sum = 0, k = 0, last = 0;
          for (const r of cp.lessons.values()) {
            if (r.total) {
              sum += r.best / r.total;
              k++;
            }
            last = Math.max(last, Date.parse(r.updated_at) || 0);
          }
          if (cp.exam) last = Math.max(last, Date.parse(cp.exam.updated_at) || 0);
          return (
            <div className="pc lc" key={c.id} style={lineStyle(c.color)}>
              <div className="pc-h">
                <span className="dotc" />
                <Link href={`/courses/${c.id}`}>{c.title}</Link>
                {cp.exam?.passed ? <span className="sp pub">Complete</span> : <span className="sp draft">In progress</span>}
              </div>
              <div className="prog">
                <div className="bar">
                  <i style={{ width: `${n ? Math.round((d / n) * 100) : 0}%` }} />
                </div>
                <span>
                  {d} of {n} stations passed
                </span>
              </div>
              <div className="pc-m">
                Average lesson score {k ? `${Math.round((sum / k) * 100)}%` : "—"} · Final exam{" "}
                {cp.exam ? `${cp.exam.best}/${cp.exam.total}${cp.exam.passed ? " (passed)" : " (not passed yet)"}` : "not taken"} · Last activity{" "}
                {last ? day(last) : "—"}
              </div>
              <details>
                <summary>Lesson results</summary>
                <div className="scroll">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Lesson</th>
                        <th className="n">Best score</th>
                        <th className="n">Last score</th>
                        <th className="n">Attempts</th>
                        <th>Status</th>
                        <th className="n">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ls.map((l, i) => {
                        const r = cp.lessons.get(i);
                        return (
                          <tr key={i}>
                            <td>
                              {i + 1}. {l?.title}
                            </td>
                            {r ? (
                              <>
                                <td className="n">{r.best}/{r.total}</td>
                                <td className="n">{r.last}/{r.total}</td>
                                <td className="n">{r.tries}</td>
                                <td>{r.passed ? <span className="cd">Passed</span> : "Not passed"}</td>
                                <td className="n">{day(r.updated_at)}</td>
                              </>
                            ) : (
                              <>
                                <td className="n mute">—</td>
                                <td className="n mute">—</td>
                                <td className="n mute">—</td>
                                <td className="mute">Not taken</td>
                                <td></td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                      {cp.exam && (
                        <tr>
                          <td><b>Final exam</b></td>
                          <td className="n">{cp.exam.best}/{cp.exam.total}</td>
                          <td className="n">{cp.exam.last}/{cp.exam.total}</td>
                          <td className="n">{cp.exam.tries}</td>
                          <td>{cp.exam.passed ? <span className="cd">Passed</span> : "Not passed"}</td>
                          <td className="n">{day(cp.exam.updated_at)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          );
        })
      ) : (
        <div className="empty">
          <p>No results yet. They appear after the first station test.</p>
        </div>
      )}
      {notYet.length > 0 && (
        <p className="mute" style={{ marginTop: 18 }}>
          <b>Not started:</b> {notYet.map((c) => c.title).join(", ")}
        </p>
      )}
    </section>
  );
}
