import type { Result } from "./types";

/** One learner's results for one course: station results by position, plus the exam. */
export type CourseProgress = { lessons: Map<number, Result>; exam: Result | null };

export const emptyProgress = (): CourseProgress => ({ lessons: new Map(), exam: null });

export function groupProgress(lessonRows: Result[], examRows: Result[]) {
  const by = new Map<string, CourseProgress>();
  const get = (id: string) => {
    let p = by.get(id);
    if (!p) by.set(id, (p = emptyProgress()));
    return p;
  };
  for (const r of lessonRows) get(r.course_id).lessons.set(r.position ?? 0, r);
  for (const r of examRows) get(r.course_id).exam = r;
  return by;
}

export const passedCount = (n: number, p: CourseProgress) => {
  let d = 0;
  for (let i = 0; i < n; i++) if (p.lessons.get(i)?.passed) d++;
  return d;
};

/** First station not yet passed, or -1 when all are passed. */
export const nextStation = (n: number, p: CourseProgress) => {
  for (let i = 0; i < n; i++) if (!p.lessons.get(i)?.passed) return i;
  return -1;
};

export const isUnlocked = (i: number, p: CourseProgress, admin: boolean) =>
  admin || i === 0 || !!p.lessons.get(i - 1)?.passed;

/** Station state for the metro dots: d = passed, n = next/open, "" = locked. */
export const stationState = (i: number, p: CourseProgress): "d" | "n" | "" =>
  p.lessons.get(i)?.passed ? "d" : i === 0 || p.lessons.get(i - 1)?.passed ? "n" : "";

export const started = (p: CourseProgress | undefined) => !!p && (!!p.exam || p.lessons.size > 0);

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const day = (t: string | number) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
