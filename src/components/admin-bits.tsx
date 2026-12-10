import Link from "next/link";
import { ACTIONS } from "@/lib/logs";
import type { LogEntry } from "@/lib/admin-data";

const TABS = [
  ["courses", "Courses", "/admin"],
  ["team", "Team progress", "/admin/team"],
  ["people", "People", "/admin/people"],
  ["activity", "Activity", "/admin/activity"],
  ["import", "Import", "/admin/import"],
  ["dev", "Dev", "/admin/dev"],
] as const;

export function AdminTabs({ on, dev = false }: { on: (typeof TABS)[number][0]; dev?: boolean }) {
  return (
    <nav className="tabs" aria-label="Admin sections">
      {TABS.filter(([k]) => k !== "dev" || dev).map(([k, label, href]) => (
        <Link key={k} href={href} className={k === on ? "on" : ""} aria-current={k === on ? "page" : undefined}>
          {label}
          {k === "dev" && <span className="only-you">Only you</span>}
        </Link>
      ))}
    </nav>
  );
}

const when = (t: string) =>
  new Date(t).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });

/** A change log as a metro line: newest first, each stop a change. */
export function LogList({ entries, showCourse, liveIds }: { entries: LogEntry[]; showCourse?: boolean; liveIds?: Set<string> }) {
  if (!entries.length)
    return (
      <div className="empty">
        <p>No changes recorded yet. Changes made from now on appear here.</p>
      </div>
    );
  return (
    <ol className="log">
      {entries.map((e) => (
        <li key={e.id}>
          <div className="lg-h">
            <span className={`sp a-${e.action}`}>{ACTIONS[e.action] ?? e.action}</span>
            <b>{e.target}</b>
          </div>
          <div className="lg-m">
            {showCourse && (
              <>
                {liveIds?.has(e.course_id) ? (
                  <Link href={`/courses/${e.course_id}`}>{e.course_title}</Link>
                ) : (
                  e.course_title || "Deleted course"
                )}
                {" · "}
              </>
            )}
            {e.actorName} · {when(e.created_at)}
          </div>
          {e.changes.length > 0 && (
            <ul>
              {e.changes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
