import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { DevNav, Dot } from "@/components/dev/dev-nav";
import { AutoGradeToggle, GradeMissing } from "@/components/dev/evals-controls";
import { requireDeveloper } from "@/lib/dev";
import { createAdminClient } from "@/lib/supabase/admin";
import { autoGradeOn } from "@/lib/grading";
import { langfuseEnabled, traceUrl } from "@/lib/langfuse";
import { aiEnabled } from "@/lib/ai";

export const metadata: Metadata = { title: "Evals · Dev · Briefed" };
export const maxDuration = 300;

export default function EvalsPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening evals…</div>}>
        <Evals />
      </Suspense>
    </section>
  );
}

type Row = {
  course_id: string;
  position: number;
  course_title: string;
  lesson_title: string;
  accuracy: number;
  clarity: number;
  test_quality: number;
  reason: string;
  writer_version: number | null;
  trace_id: string | null;
  graded_at: string;
};

// Request time is fine here: requireDeveloper() has already marked this render as dynamic.
const daysAgo = (n: number) => Date.now() - n * 86400000;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const fmt = (v: number | null) => (v === null ? "—" : v.toFixed(1));

async function Evals() {
  await requireDeveloper();
  const db = createAdminClient();
  const [{ data }, { data: written }, auto] = await Promise.all([
    db.from("lesson_grades").select("*").order("graded_at", { ascending: false }).limit(500),
    db.from("course_lessons").select("course_id, position").not("content", "is", null),
    autoGradeOn(),
  ]);
  const all = (data ?? []) as Row[];
  // One row per lesson: its latest grade.
  const seen = new Set<string>();
  const latest = all.filter((g) => {
    const k = `${g.course_id}/${g.position}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const since = daysAgo(30);
  const recent = all.filter((g) => new Date(g.graded_at).getTime() >= since);
  const ungraded = (written ?? []).filter((l) => !seen.has(`${l.course_id}/${l.position}`)).length;

  const byVersion = new Map<number, number[]>();
  for (const g of all)
    if (g.writer_version) byVersion.set(g.writer_version, [...(byVersion.get(g.writer_version) ?? []), (g.accuracy + g.clarity + g.test_quality) / 3]);
  const versions = [...byVersion].map(([v, xs]) => ({ v, avg: mean(xs)!, n: xs.length })).sort((a, b) => b.v - a.v);

  const shown = latest.slice(0, 15);
  const links = await Promise.all(shown.map((g) => (g.trace_id ? traceUrl(g.trace_id) : Promise.resolve(null))));
  const on = langfuseEnabled();

  return (
    <>
      <AdminHeader on="dev" />
      <DevNav
        on="evals"
        status={
          <>
            <Dot ok={on} /> {on ? "Scores also go to Langfuse" : "Langfuse not connected: grades are kept in Briefed only"}
          </>
        }
      />

      <div className="kpis">
        <div>
          <span>Lessons graded, last 30 days</span>
          <b>{recent.length}</b>
        </div>
        <div>
          <span>Accuracy</span>
          <b>
            {fmt(mean(recent.map((g) => g.accuracy)))}
            <small> / 5</small>
          </b>
        </div>
        <div>
          <span>Clarity</span>
          <b>
            {fmt(mean(recent.map((g) => g.clarity)))}
            <small> / 5</small>
          </b>
        </div>
        <div>
          <span>Test quality</span>
          <b>
            {fmt(mean(recent.map((g) => g.test_quality)))}
            <small> / 5</small>
          </b>
        </div>
      </div>

      <div className="dev-grid wide">
        <section className="dev-card">
          <div className="dev-card-h">
            <h2>Recently graded lessons</h2>
            {aiEnabled() && <GradeMissing count={ungraded} />}
          </div>
          {shown.length ? (
            <div className="table-wrap">
              <table className="grades">
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Prompt</th>
                    <th>Accuracy</th>
                    <th>Clarity</th>
                    <th>Test</th>
                    <th>
                      <span className="sr">Trace</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((g, i) => (
                    <tr key={`${g.course_id}-${g.position}`}>
                      <td>
                        <Link href={`/courses/${g.course_id}/lessons/${g.position + 1}`}>
                          <b>{g.lesson_title}</b>
                        </Link>
                        <span className="mute sm">
                          {g.course_title}
                          {g.reason && <> · “{g.reason}”</>}
                        </span>
                      </td>
                      <td>{g.writer_version ? `v${g.writer_version}` : <span className="mute">—</span>}</td>
                      {[g.accuracy, g.clarity, g.test_quality].map((s, k) => (
                        <td key={k} className={s <= 3 ? "low" : ""}>
                          {s}
                        </td>
                      ))}
                      <td>
                        {links[i] ? (
                          <a href={links[i]!} target="_blank" rel="noreferrer">
                            Trace
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mute">
              No lessons graded yet. New lessons are graded after Claude writes them
              {ungraded ? ", and you can grade the existing ones with the button above." : "."}
            </p>
          )}
        </section>

        <div className="dev-side">
          <section className="dev-card">
            <h2>By prompt version</h2>
            {versions.length ? (
              <div className="vbars">
                {versions.map((v, i) => (
                  <div key={v.v}>
                    <div className="vbar-h">
                      <b>Lesson writer v{v.v}</b>
                      <span>
                        {v.avg.toFixed(1)} · {v.n} lesson{v.n === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="vbar">
                      <span style={{ width: `${(v.avg / 5) * 100}%`, opacity: i ? 0.5 : 1 }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mute sm">Shows once lessons written with a Langfuse prompt version have been graded.</p>
            )}
            <p className="mute sm">Average of the three scores, per version of the Lesson writer.</p>
          </section>

          <section className="dev-card">
            <h2>How grading works</h2>
            <p className="sm">
              After Claude writes a lesson, the Lesson grader reads it and scores accuracy, clarity and test quality from
              1 to 5, with a one-line reason.{on ? " Scores are also saved in Langfuse on that lesson’s trace." : ""}
            </p>
            <AutoGradeToggle on={auto} />
            <Link className="link" href="/admin/dev/prompts?p=judge">
              Edit the Lesson grader prompt
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
