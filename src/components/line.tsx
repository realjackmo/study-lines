import Link from "next/link";
import { lineStyle, pal } from "@/lib/types";
import { passedCount, stationState, type CourseProgress } from "@/lib/progress";
import type { LibraryItem } from "@/lib/data";

/** The small metro line on course cards: a dot per station plus the terminus. */
export function MiniLine({ n, p }: { n: number; p: CourseProgress }) {
  const all = passedCount(n, p) === n;
  const states = Array.from({ length: n + 1 }, (_, i) =>
    i < n ? stationState(i, p) : p.exam?.passed ? "d" : all ? "n" : "",
  );
  return (
    <div className="mini" aria-hidden="true">
      {states.map((st, i) => (
        <span key={i} style={{ display: "contents" }}>
          {i > 0 && <i className={`seg${st ? " on" : ""}`} />}
          <b className={`st ${st}${i === n ? " end" : ""}`} />
        </span>
      ))}
    </div>
  );
}

export function CourseCard({ item, admin }: { item: LibraryItem; admin: boolean }) {
  const { course: c, lessons, progress: p } = item;
  const n = lessons.length;
  const d = passedCount(n, p);
  const published = c.status === "published";
  return (
    <Link className="card lc" href={`/courses/${c.id}`} style={lineStyle(c.color)}>
      <MiniLine n={n} p={p} />
      <h3>{c.title}</h3>
      <p>{c.summary}</p>
      <div className="meta">
        <span>
          {admin && <span className={`sp ${published ? "pub" : "draft"}`}>{published ? "Published" : "Draft"}</span>}{" "}
          {n} lessons · {c.level}
        </span>
        <span>{p.exam?.passed ? "Course complete" : d ? `${d} of ${n} passed` : "Not started"}</span>
      </div>
    </Link>
  );
}

export const lineName = (color: number) => pal(color).n;
