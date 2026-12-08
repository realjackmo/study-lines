import "server-only";
import { createClient } from "@/lib/supabase/server";
import { normContent, normResources } from "@/lib/content";
import { groupProgress, emptyProgress } from "@/lib/progress";
import type { Course, LessonRow, QuizQuestion, Result } from "@/lib/types";
import type { Me } from "@/lib/auth";
import { importExport, type PrototypeExport } from "@/lib/import";
import { addLog } from "@/lib/logs";
import starter from "../../supabase/seed/starter-courses.json";

// All reads run as the signed-in user, so row-level security decides what comes back:
// employees see published courses only, admins see drafts too.

const COURSE_COLS = "id, title, summary, topic, level, focus, color, status, resources, created_at, published_at";
const LESSON_COLS = "course_id, position, title, goal, minutes, resources, generated_at, edited_at";

const toCourse = (c: Course): Course => ({ ...c, resources: normResources(c.resources) });
const toLesson = (l: LessonRow): LessonRow => ({ ...l, resources: normResources(l.resources) });

/** Every visible course with its stations, and the user's progress, newest course first. */
export async function getLibrary(userId: string) {
  const supabase = await createClient();
  const [courses, lessons, lr, er] = await Promise.all([
    supabase.from("courses").select(COURSE_COLS).order("created_at", { ascending: false }),
    supabase.from("course_lessons").select(LESSON_COLS).order("position"),
    supabase.from("lesson_results").select("*").eq("user_id", userId),
    supabase.from("exam_results").select("*").eq("user_id", userId),
  ]);
  const err = courses.error || lessons.error || lr.error || er.error;
  if (err) throw new Error(err.message);
  const byCourse = new Map<string, LessonRow[]>();
  for (const l of (lessons.data ?? []) as LessonRow[]) {
    const list = byCourse.get(l.course_id) ?? [];
    list.push(toLesson(l));
    byCourse.set(l.course_id, list);
  }
  const progress = groupProgress((lr.data ?? []) as Result[], (er.data ?? []) as Result[]);
  return ((courses.data ?? []) as Course[])
    .map(toCourse)
    .filter((c) => (byCourse.get(c.id)?.length ?? 0) > 0)
    .map((course) => ({
      course,
      lessons: byCourse.get(course.id)!,
      progress: progress.get(course.id) ?? emptyProgress(),
    }));
}
export type LibraryItem = Awaited<ReturnType<typeof getLibrary>>[number];

/** One course with its stations and the user's progress, or null if it isn't visible. */
export async function getCourse(id: string, userId: string) {
  const supabase = await createClient();
  const [course, lessons, lr, er] = await Promise.all([
    supabase.from("courses").select(COURSE_COLS).eq("id", id).maybeSingle(),
    supabase.from("course_lessons").select(LESSON_COLS).eq("course_id", id).order("position"),
    supabase.from("lesson_results").select("*").eq("user_id", userId).eq("course_id", id),
    supabase.from("exam_results").select("*").eq("user_id", userId).eq("course_id", id),
  ]);
  const err = course.error || lessons.error || lr.error || er.error;
  if (err) throw new Error(err.message);
  if (!course.data || !lessons.data?.length) return null;
  const progress = groupProgress((lr.data ?? []) as Result[], (er.data ?? []) as Result[]).get(id) ?? emptyProgress();
  return {
    course: toCourse(course.data as Course),
    lessons: (lessons.data as LessonRow[]).map(toLesson),
    progress,
  };
}

export async function getLessonContent(courseId: string, position: number) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("course_lessons")
    .select("content, edited_at")
    .eq("course_id", courseId)
    .eq("position", position)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { content: normContent(data.content), edited: !!data.edited_at } : null;
}

/** Test questions without answers (position null = final exam). Null when no test exists yet. */
export async function getQuiz(courseId: string, position: number | null): Promise<QuizQuestion[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_quiz", { p_course: courseId, p_position: position });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data) || !data.length) return null;
  return (data as QuizQuestion[]).filter((q) => q && typeof q.q === "string" && Array.isArray(q.options));
}

export async function getPeople() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name, department, position, role, created_at")
    .order("last_name")
    .order("first_name");
  if (error) throw new Error(error.message);
  return data as {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    department: string;
    position: string;
    role: "admin" | "employee";
    created_at: string;
  }[];
}

/**
 * Loads the starter courses (copied from the prototype) the first time an admin opens an empty
 * library. Writes go through RLS as that admin. Returns true when it loaded them.
 */
export async function ensureStarterCourses(me: Me) {
  if (me.role !== "admin") return false;
  const supabase = await createClient();
  const { count, error } = await supabase.from("courses").select("id", { count: "exact", head: true });
  if (error || count) return false;
  const data = starter as unknown as PrototypeExport;
  await importExport(supabase, data);
  for (const [id, c] of Object.entries(data.courses ?? {}))
    await addLog(me.id, id, c.title ?? "", "imported", "Course", ["Copied from the Study Lines prototype"]);
  return true;
}
