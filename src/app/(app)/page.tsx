import Link from "next/link";
import { Suspense } from "react";
import { MiniLine } from "@/components/line";
import { firstName, requireMe } from "@/lib/auth";
import { getLibrary, type LibraryItem } from "@/lib/data";
import { day, nextStation, passedCount, plural, started } from "@/lib/progress";
import { lineStyle } from "@/lib/types";

export default function HomePage() {
  return (
    <section className="wrap home">
      <Suspense fallback={<div className="load">Opening your dashboard…</div>}>
        <Dashboard />
      </Suspense>
    </section>
  );
}

function stats(items: LibraryItem[]) {
  let passed = 0, done = 0, tries = 0, sum = 0, cnt = 0, last = 0;
  for (const { progress: p } of items) {
    for (const r of [...p.lessons.values(), ...(p.exam ? [p.exam] : [])]) {
      if (r.total) {
        sum += r.best / r.total;
        cnt++;
      }
      tries += r.tries;
      last = Math.max(last, Date.parse(r.updated_at) || 0);
    }
    for (const r of p.lessons.values()) if (r.passed) passed++;
    if (p.exam?.passed) done++;
  }
  return { passed, done, tries, last, avg: cnt ? Math.round((sum / cnt) * 100) : null };
}

/** Where the "Continue" button goes: the first station not passed, else the exam. */
const nextHref = ({ course, lessons, progress }: LibraryItem) => {
  const nx = nextStation(lessons.length, progress);
  return nx >= 0 ? `/courses/${course.id}/lessons/${nx + 1}` : `/courses/${course.id}/exam`;
};

function Row({ item }: { item: LibraryItem }) {
  const { course: c, lessons, progress: p } = item;
  const n = lessons.length;
  const d = passedCount(n, p);
  const nx = nextStation(n, p);
  return (
    <div className="crow lc" style={lineStyle(c.color)}>
      <div>
        <MiniLine n={n} p={p} />
        <Link className="ct" href={`/courses/${c.id}`}>
          {c.title}
        </Link>
        <small>
          {p.exam?.passed
            ? `Complete · final exam ${p.exam.best}/${p.exam.total}`
            : `${d} of ${n} stations passed · next: ${nx >= 0 ? `lesson ${nx + 1}` : "final exam"}`}
        </small>
      </div>
      {p.exam?.passed ? (
        <Link className="btn gh" href={`/courses/${c.id}`}>
          Review
        </Link>
      ) : (
        <Link className="btn c" href={nextHref(item)}>
          {d ? "Continue" : "Start"}
        </Link>
      )}
    </div>
  );
}

function greet() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

async function Dashboard() {
  const me = await requireMe();
  const all = await getLibrary(me.id);
  // The dashboard is personal: admins see their own learning here, drafts stay in Courses.
  const items = all.filter((x) => x.course.status === "published" || started(x.progress));
  const st = stats(items);
  const inProgress = items.filter((x) => started(x.progress) && !x.progress.exam?.passed);
  const finished = items.filter((x) => x.progress.exam?.passed);
  const fresh = items.filter((x) => !started(x.progress));

  const recent = items
    .flatMap(({ course, lessons, progress }) => [
      ...[...progress.lessons.entries()]
        .filter(([i]) => lessons[i])
        .map(([i, r]) => ({ course, t: `Lesson ${i + 1}: ${lessons[i].title}`, r })),
      ...(progress.exam ? [{ course, t: "Final exam", r: progress.exam }] : []),
    ])
    .sort((a, b) => Date.parse(b.r.updated_at) - Date.parse(a.r.updated_at));

  // Resume: the course touched most recently that isn't finished.
  const resume = recent.map((x) => items.find((i) => i.course.id === x.course.id)!).find((i) => !i.progress.exam?.passed);
  const sub = st.passed
    ? `You’ve passed ${plural(st.passed, "station")}${st.done ? ` and completed ${plural(st.done, "course")}` : ""}. Keep the streak going.`
    : items.length
      ? "Pick a course below to take your first station test."
      : "No courses have been published yet. Check back soon.";

  let hero: React.ReactNode = null;
  if (resume) {
    const nx = nextStation(resume.lessons.length, resume.progress);
    hero = (
      <Link className="resume" href={nextHref(resume)} style={lineStyle(resume.course.color)}>
        <span>
          <span className="k">Pick up where you left off · {resume.course.title}</span>
          <b>{nx >= 0 ? `Lesson ${nx + 1}: ${resume.lessons[nx].title}` : "Final exam"}</b>
        </span>
        <span aria-hidden="true">→</span>
      </Link>
    );
  } else if (fresh[0]) {
    hero = (
      <Link className="resume" href={`/courses/${fresh[0].course.id}`} style={lineStyle(fresh[0].course.color)}>
        <span>
          <span className="k">Start your first course</span>
          <b>{fresh[0].course.title}</b>
        </span>
        <span aria-hidden="true">→</span>
      </Link>
    );
  }

  return (
    <>
      <div className="hero">
        <div>
          <p className="mute" style={{ margin: "0 0 6px", fontWeight: 600 }}>
            {me.email}
          </p>
          <h1>
            {greet()}, {firstName(me)}
          </h1>
          <p className="lead" style={{ marginTop: 12 }}>
            {sub}
          </p>
        </div>
        <div>{hero}</div>
      </div>
      <div className="tiles">
        <div className="tile"><b>{st.done}</b><span>courses completed</span></div>
        <div className="tile"><b>{inProgress.length}</b><span>in progress</span></div>
        <div className="tile"><b>{st.passed}</b><span>stations passed</span></div>
        <div className="tile"><b>{st.avg === null ? "—" : `${st.avg}%`}</b><span>average test score</span></div>
        <div className="tile"><b>{st.tries}</b><span>test attempts</span></div>
        <div className="tile">
          <b style={{ fontSize: 22, paddingTop: 6 }}>{st.last ? day(st.last) : "—"}</b>
          <span>last activity</span>
        </div>
      </div>
      <div className="cols">
        <div>
          <h2 className="h2s">Your courses</h2>
          {inProgress.length || finished.length ? (
            [...inProgress, ...finished].map((x) => <Row key={x.course.id} item={x} />)
          ) : (
            <div className="empty"><p>You haven’t started a course yet.</p></div>
          )}
          {fresh.length > 0 && (
            <>
              <h2 className="h2s" style={{ marginTop: 34 }}>Not started yet</h2>
              {fresh.slice(0, 4).map((x) => <Row key={x.course.id} item={x} />)}
              {fresh.length > 4 && (
                <p><Link href="/courses">See all {fresh.length} courses</Link></p>
              )}
            </>
          )}
        </div>
        <div>
          <h2 className="h2s">Recent results</h2>
          {recent.length ? (
            <ul className="rr">
              {recent.slice(0, 8).map((x, i) => (
                <li key={i} className="lc" style={lineStyle(x.course.color)}>
                  <span className="dotc" />
                  <div>
                    <Link href={`/courses/${x.course.id}`}>{x.course.title}</Link>
                    <small>{x.t} · {day(x.r.updated_at)}</small>
                  </div>
                  <b className={x.r.passed ? "cd" : ""}>{x.r.last}/{x.r.total}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mute">Your test scores will appear here.</p>
          )}
          <div className="box" style={{ marginTop: 22 }}>
            <h3>Signed in</h3>
            <p className="sm" style={{ margin: "6px 0 0" }}>
              {me.email}
              {(me.department || me.position) && <><br />{[me.position, me.department].filter(Boolean).join(" · ")}</>}
              <br />Role: {me.role === "admin" ? "Admin" : "Employee"}
            </p>
          </div>
        </div>
      </div>
      {me.role === "admin" && all.length > items.length && (
        <p className="mute sm" style={{ marginTop: 28 }}>
          {plural(all.length - items.length, "draft course")} hidden here. <Link href="/courses">See all courses</Link>.
        </p>
      )}
    </>
  );
}

