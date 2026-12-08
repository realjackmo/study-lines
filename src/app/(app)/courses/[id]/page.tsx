import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ResLink } from "@/components/lesson-body";
import { lineName } from "@/components/line";
import { StatusButton } from "@/components/status-button";
import { WriteAll } from "@/components/claude-buttons";
import { aiEnabled } from "@/lib/ai";
import { hasExam } from "@/lib/admin-data";
import { requireMe } from "@/lib/auth";
import { getCourse } from "@/lib/data";
import { isUnlocked, nextStation, passedCount, stationState } from "@/lib/progress";
import { EXAM_PASS, lineStyle } from "@/lib/types";

// Claude writing runs in Server Actions on this page and can take up to a couple of minutes.
export const maxDuration = 300;

export default function CoursePage({ params }: PageProps<"/courses/[id]">) {
  return (
    <Suspense fallback={<div className="load">Opening the line…</div>}>
      <Course params={params} />
    </Suspense>
  );
}

async function Course({ params }: { params: PageProps<"/courses/[id]">["params"] }) {
  const { id } = await params;
  const me = await requireMe();
  const admin = me.role === "admin";
  const data = await getCourse(id, me.id);
  if (!data) notFound();
  const { course: c, lessons, progress: p } = data;
  const n = lessons.length;
  const d = passedCount(n, p);
  const nx = nextStation(n, p);
  const ex = p.exam;
  const examOpen = d === n || admin;
  const est = ex?.passed ? "d" : d === n ? "n" : "";

  const examInner = (
    <>
      <span className={`dot end ${est}`} />
      <span className="tx">
        <span className="kk">Terminus</span>
        <b>Final exam</b>
        <small>Questions from every station. Pass with {Math.round(EXAM_PASS * 100)}%.</small>
      </span>
      <span className={`tag ${est}`}>
        {ex?.passed
          ? `Passed ${ex.best}/${ex.total}`
          : d === n
            ? ex
              ? `Scored ${ex.best}/${ex.total}, retry`
              : "Ready"
            : "Locked"}
      </span>
    </>
  );

  return (
    <section className="wrap crs lc" style={lineStyle(c.color)}>
      <Link className="back" href="/courses">
        ← {admin ? "Courses" : "My courses"}
      </Link>
      <div className="crs-h">
        <span className="pill">
          {lineName(c.color)} line · {c.level}
        </span>
        {admin && c.status === "draft" && (
          <span className="sp draft" style={{ marginLeft: 8 }}>
            Draft
          </span>
        )}
        <h1>{c.title}</h1>
        <p className="lead">{c.summary}</p>
        <div className="prog">
          <div className="bar">
            <i style={{ width: `${Math.round((d / n) * 100)}%` }} />
          </div>
          <span>
            {d} of {n} stations passed
          </span>
        </div>
        {ex?.passed && (
          <p className="done-msg">
            <b>Line complete.</b> You passed every station and the final exam.
          </p>
        )}
        {!ex?.passed &&
          (nx >= 0 ? (
            <Link className="btn c" href={`/courses/${c.id}/lessons/${nx + 1}`}>
              {d ? "Continue" : "Start"} with lesson {nx + 1}
            </Link>
          ) : (
            <Link className="btn c" href={`/courses/${c.id}/exam`}>
              Take the final exam
            </Link>
          ))}
      </div>

      {admin && (
        <AdminPanel
          id={c.id}
          published={c.status === "published"}
          unwritten={lessons.filter((l) => !(l.generated_at || l.edited_at)).map((l) => l.position)}
          total={n}
        />
      )}

      {c.resources.length > 0 && (
        <section className="pre">
          <h2>Before you start</h2>
          <p className="mute sm">Resources recommended by your team for this course.</p>
          <ul className="rl">
            {c.resources.map((r, i) => (
              <li key={i}>
                <div>
                  <ResLink r={r} />
                  {r.note && <small>{r.note}</small>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="route">
        {lessons.map((l, i) => {
          const r = p.lessons.get(i);
          const st = stationState(i, p);
          const written = !!(l.generated_at || l.edited_at);
          const inner = (
            <>
              <span className={`dot ${st}`} />
              <span className="tx">
                <span className="kk">
                  Lesson {i + 1} · {l.minutes} min
                  {l.resources.length > 0 && ` · ${l.resources.length} resource${l.resources.length > 1 ? "s" : ""}`}
                </span>
                <b>{l.title}</b>
                <small>{l.goal}</small>
              </span>
              {admin && !written ? (
                <span className="tag w">Not written</span>
              ) : (
                <span className={`tag ${st}`}>
                  {r?.passed
                    ? `Passed ${r.best}/${r.total}`
                    : st === "n"
                      ? r
                        ? `Scored ${r.best}/${r.total}, retry`
                        : "Next stop"
                      : "Locked"}
                </span>
              )}
            </>
          );
          return isUnlocked(i, p, admin) ? (
            <Link key={i} className={`stn${st ? "" : " lock"}`} href={`/courses/${c.id}/lessons/${i + 1}`}>
              {inner}
            </Link>
          ) : (
            <div key={i} className="stn lock">
              {inner}
            </div>
          );
        })}
        {examOpen ? (
          <Link className={`stn${est ? "" : " lock"}`} href={`/courses/${c.id}/exam`}>
            {examInner}
          </Link>
        ) : (
          <div className="stn lock">{examInner}</div>
        )}
      </div>
    </section>
  );
}

async function AdminPanel({ id, published, unwritten, total }: { id: string; published: boolean; unwritten: number[]; total: number }) {
  const examReady = (await hasExam([id])).has(id);
  const left = unwritten.length;
  const written = total - left;
  return (
    <div className="adm">
      <div className="adm-h">
        <span className={`sp ${published ? "pub" : "draft"}`}>{published ? "Published" : "Draft"}</span>
        <span>
          <b>
            {written} of {total}
          </b>{" "}
          lessons written · final exam {examReady ? "ready" : "not prepared"}
        </span>
      </div>
      <p className="mute sm">
        {published
          ? "Employees can see and take this course."
          : "Only admins can see this course. Review the lessons, then publish it."}
        {left > 0 && ` ${left} lesson${left > 1 ? "s aren’t" : " isn’t"} written yet; employees would see “not ready” there.`}
      </p>
      <div className="acts">
        <StatusButton id={id} published={published} />
        <Link className="btn gh" href={`/courses/${id}/edit`}>
          Edit course and resources
        </Link>
        <Link className="btn gh" href={`/courses/${id}/exam/edit`}>
          {examReady ? "Edit exam" : "Prepare the exam"}
        </Link>
        <Link className="btn gh" href={`/courses/${id}/log`}>
          Change log
        </Link>
        <WriteAll id={id} positions={unwritten} enabled={aiEnabled()} />
      </div>
    </div>
  );
}
