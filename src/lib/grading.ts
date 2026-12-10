import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { runClaude } from "@/lib/ai";
import { addScore, langfuseEnabled } from "@/lib/langfuse";
import { judgeVars } from "@/lib/prompts";

export const SCORES = ["accuracy", "clarity", "test_quality"] as const;
export type Grade = { accuracy: number; clarity: number; test_quality: number; reason: string };

const clamp = (v: unknown) => Math.min(5, Math.max(1, Math.round(Number(v) || 0)));

/** Is automatic grading after each new lesson on? Default on. */
export async function autoGradeOn() {
  const { data } = await createAdminClient().from("dev_settings").select("value").eq("key", "auto_grade").maybeSingle();
  return data?.value !== false;
}

export async function setAutoGrade(on: boolean) {
  const { error } = await createAdminClient().from("dev_settings").upsert({ key: "auto_grade", value: on });
  if (error) throw new Error(error.message);
}

/**
 * Has Claude grade one written lesson, saves the grade, and adds the scores to Langfuse: on the
 * writing trace when we know it (so Langfuse can compare prompt versions), else on the grading trace.
 */
export async function gradeLesson(o: {
  courseId: string;
  position: number;
  userId?: string;
  writerVersion?: number | null;
  writerTraceId?: string;
}): Promise<Grade> {
  const db = createAdminClient();
  const [{ data: course }, { data: lesson }, { data: quiz }] = await Promise.all([
    db.from("courses").select("title, level").eq("id", o.courseId).maybeSingle(),
    db.from("course_lessons").select("title, goal, content").eq("course_id", o.courseId).eq("position", o.position).maybeSingle(),
    db.from("lesson_quizzes").select("questions").eq("course_id", o.courseId).eq("position", o.position).maybeSingle(),
  ]);
  if (!course || !lesson?.content) throw new Error("That lesson isn’t written yet.");

  const { out, traceId, version } = await runClaude<Partial<Grade>>({
    key: "judge",
    maxTokens: 600,
    userId: o.userId,
    course: { id: o.courseId, title: course.title, position: o.position },
    vars: judgeVars({
      courseTitle: course.title,
      level: course.level,
      position: o.position,
      title: lesson.title,
      goal: lesson.goal,
      body: lesson.content.body ?? [],
      quiz: quiz?.questions ?? [],
    }),
  });
  const grade: Grade = {
    accuracy: clamp(out.accuracy),
    clarity: clamp(out.clarity),
    test_quality: clamp(out.test_quality),
    reason: String(out.reason ?? "").slice(0, 300),
  };
  const scoreTrace = o.writerTraceId ?? traceId;
  const { error } = await db.from("lesson_grades").insert({
    course_id: o.courseId,
    position: o.position,
    course_title: course.title,
    lesson_title: lesson.title,
    ...grade,
    writer_version: o.writerVersion ?? null,
    judge_version: version,
    trace_id: langfuseEnabled() ? scoreTrace : null,
  });
  if (error) throw new Error(error.message);
  await Promise.all(SCORES.map((s) => addScore(scoreTrace, s, grade[s], s === "accuracy" ? grade.reason : undefined)));
  return grade;
}
