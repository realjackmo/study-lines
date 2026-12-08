import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { normContent, normResources } from "@/lib/content";
import { cleanQuiz, type Question } from "@/lib/edit";
import { groupProgress, type CourseProgress } from "@/lib/progress";
import type { Course, LessonContent, LessonRow, Result } from "@/lib/types";

// Admin-only reads. They run as the signed-in user, so RLS returns nothing for employees.

export type AdminLesson = LessonRow & { content: LessonContent | null; quiz: Question[] };

export async function getCourseAdmin(id: string) {
  const supabase = await createClient();
  const [course, lessons, quizzes, exam] = await Promise.all([
    supabase.from("courses").select("*").eq("id", id).maybeSingle(),
    supabase.from("course_lessons").select("*").eq("course_id", id).order("position"),
    supabase.from("lesson_quizzes").select("position, questions").eq("course_id", id),
    supabase.from("exams").select("questions").eq("course_id", id).maybeSingle(),
  ]);
  const err = course.error || lessons.error || quizzes.error || exam.error;
  if (err) throw new Error(err.message);
  if (!course.data) return null;
  const qmap = new Map((quizzes.data ?? []).map((q) => [q.position as number, cleanQuiz(q.questions)]));
  return {
    course: { ...(course.data as Course), resources: normResources(course.data.resources) },
    lessons: ((lessons.data ?? []) as (LessonRow & { content: unknown })[]).map(
      (l): AdminLesson => ({
        ...l,
        resources: normResources(l.resources),
        content: normContent(l.content),
        quiz: qmap.get(l.position) ?? [],
      }),
    ),
    exam: exam.data ? cleanQuiz(exam.data.questions) : [],
  };
}

export type LogEntry = {
  id: number;
  course_id: string;
  course_title: string;
  actor: string | null;
  action: string;
  target: string;
  changes: string[];
  created_at: string;
  actorName: string;
};

export async function getLogs(courseId?: string, limit = 150): Promise<LogEntry[]> {
  const supabase = await createClient();
  let q = supabase.from("course_logs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (courseId) q = q.eq("course_id", courseId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const ids = [...new Set((data ?? []).map((e) => e.actor).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await supabase.from("profiles").select("id, first_name, last_name, email").in("id", ids);
    for (const p of ps ?? []) names.set(p.id, `${p.first_name} ${p.last_name}`.trim() || p.email);
  }
  return (data ?? []).map((e) => ({
    ...e,
    changes: Array.isArray(e.changes) ? e.changes.map(String) : [],
    actorName: e.actor ? (names.get(e.actor) ?? "Someone") : "Someone",
  }));
}

export type Person = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  department: string;
  position: string;
  role: "admin" | "employee";
  created_at: string;
};

/** Everyone, every course and every result: the raw material for Team progress and person pages. */
export const getTeamData = cache(async () => {
  const supabase = await createClient();
  const [people, courses, lessons, lr, er] = await Promise.all([
    supabase.from("profiles").select("*").order("last_name").order("first_name"),
    supabase.from("courses").select("id, title, color, status, created_at").order("created_at", { ascending: false }),
    supabase.from("course_lessons").select("course_id, position, title, generated_at, edited_at").order("position"),
    supabase.from("lesson_results").select("*"),
    supabase.from("exam_results").select("*"),
  ]);
  const err = people.error || courses.error || lessons.error || lr.error || er.error;
  if (err) throw new Error(err.message);
  const stations = new Map<string, { title: string; written: boolean }[]>();
  for (const l of lessons.data ?? []) {
    const list = stations.get(l.course_id) ?? [];
    list[l.position] = { title: l.title, written: !!(l.generated_at || l.edited_at) };
    stations.set(l.course_id, list);
  }
  const byUser = new Map<string, Map<string, CourseProgress>>();
  const lrows = (lr.data ?? []) as (Result & { user_id: string })[];
  const erows = (er.data ?? []) as (Result & { user_id: string })[];
  for (const u of new Set([...lrows, ...erows].map((r) => r.user_id)))
    byUser.set(
      u,
      groupProgress(
        lrows.filter((r) => r.user_id === u),
        erows.filter((r) => r.user_id === u),
      ),
    );
  return {
    people: (people.data ?? []) as Person[],
    courses: (courses.data ?? []) as Pick<Course, "id" | "title" | "color" | "status" | "created_at">[],
    stations,
    progress: byUser,
  };
});

export async function hasExam(courseIds: string[]) {
  if (!courseIds.length) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase.from("exams").select("course_id").in("course_id", courseIds);
  return new Set((data ?? []).map((e) => e.course_id as string));
}

/** Lesson and exam stats for one person, as on the prototype's person page. */
export function personStats(progress: Map<string, CourseProgress> | undefined) {
  let passed = 0, sum = 0, cnt = 0, done = 0, inprog = 0, last = 0, tries = 0;
  for (const p of progress?.values() ?? []) {
    let any = false;
    for (const r of p.lessons.values()) {
      any = true;
      if (r.passed) passed++;
      if (r.total) {
        sum += r.best / r.total;
        cnt++;
      }
      tries += r.tries || 1;
      last = Math.max(last, Date.parse(r.updated_at) || 0);
    }
    if (p.exam) {
      any = true;
      tries += p.exam.tries || 1;
      last = Math.max(last, Date.parse(p.exam.updated_at) || 0);
      if (p.exam.passed) done++;
    }
    if (any && !p.exam?.passed) inprog++;
  }
  return { passed, done, inprog, last, tries, avg: cnt ? Math.round((sum / cnt) * 100) : null };
}
