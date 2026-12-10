"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireDeveloper } from "@/lib/dev";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCourseAdmin } from "@/lib/admin-data";
import { AiError, forgetPrompt, runClaude } from "@/lib/ai";
import { createPromptVersion, LangfuseError, listPrompts, setPromptLabels } from "@/lib/langfuse";
import { gradeLesson, setAutoGrade, type Grade } from "@/lib/grading";
import { judgeVars, lessonText, lessonVars, PROMPT_KEYS, PROMPTS, type PromptKey } from "@/lib/prompts";
import { cleanBody, cleanQuiz } from "@/lib/edit";

type Fail = { error: string };
const fail = (e: unknown): Fail => {
  unstable_rethrow(e);
  if (e instanceof AiError || e instanceof LangfuseError) return { error: e.message };
  console.error("[dev]", e);
  return { error: e instanceof Error ? e.message : "Something went wrong. Try again." };
};
const isKey = (k: string): k is PromptKey => (PROMPT_KEYS as string[]).includes(k);

export async function savePromptVersion(key: string, text: string, message: string): Promise<{ version: number } | Fail> {
  try {
    await requireDeveloper();
    if (!isKey(key)) return { error: "Unknown prompt." };
    const prompt = String(text ?? "");
    if (prompt.trim().length < 40) return { error: "The prompt is too short to save." };
    const p = await createPromptVersion(PROMPTS[key].name, prompt.slice(0, 60000), String(message ?? "").trim().slice(0, 200));
    revalidatePath("/admin/dev/prompts");
    return { version: p.version };
  } catch (e) {
    return fail(e);
  }
}

export async function makeLive(key: string, version: number): Promise<{ ok: true } | Fail> {
  try {
    await requireDeveloper();
    if (!isKey(key) || !Number.isInteger(version) || version < 1) return { error: "Unknown version." };
    await setPromptLabels(PROMPTS[key].name, version, ["production"]);
    forgetPrompt(key);
    revalidatePath("/admin/dev/prompts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Copies the built-in prompts that aren't in Langfuse yet, each as a live version 1. */
export async function copyBuiltIns(): Promise<{ copied: number } | Fail> {
  try {
    await requireDeveloper();
    const have = new Set((await listPrompts()).map((p) => p.name));
    let copied = 0;
    for (const k of PROMPT_KEYS) {
      if (have.has(PROMPTS[k].name)) continue;
      await createPromptVersion(PROMPTS[k].name, PROMPTS[k].template, "Copied from the Briefed app", ["production"]);
      copied++;
    }
    forgetPrompt();
    revalidatePath("/admin/dev/prompts");
    return { copied };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Writes a lesson with a chosen Lesson writer version and grades the result, without saving it.
 * Lets you compare a draft version with the live one before making it live.
 */
export async function tryLessonVersion(
  version: number,
  courseId: string,
  position: number,
): Promise<{ grade: Grade; words: number; sections: number; questions: number } | Fail> {
  try {
    const me = await requireDeveloper();
    const data = await getCourseAdmin(courseId);
    const L = data?.lessons[position];
    if (!data || !L) return { error: "That lesson no longer exists." };
    const c = data.course;
    const ctx = {
      title: c.title,
      summary: c.summary,
      level: c.level,
      focus: c.focus,
      resources: c.resources,
      lessons: data.lessons.map((l) => ({ title: l.title, goal: l.goal, resources: l.resources })),
    };
    const course = { id: courseId, title: c.title, position };
    const { out } = await runClaude<Record<string, unknown>>({
      key: "lesson",
      vars: lessonVars(ctx, position),
      maxTokens: 12000,
      userId: me.id,
      course,
      version,
      tags: ["try"],
    });
    const body = cleanBody(out.body);
    const quiz = cleanQuiz(out.quiz);
    if (!body.length) throw new AiError("The lesson came back empty. Try again.");
    const { out: g } = await runClaude<Partial<Grade>>({
      key: "judge",
      maxTokens: 600,
      userId: me.id,
      course,
      tags: ["try"],
      vars: judgeVars({ courseTitle: c.title, level: c.level, position, title: L.title, goal: L.goal, body, quiz }),
    });
    const n = (v: unknown) => Math.min(5, Math.max(1, Math.round(Number(v) || 0)));
    const words = lessonText(body).split(/\s+/).filter(Boolean).length;
    return {
      grade: { accuracy: n(g.accuracy), clarity: n(g.clarity), test_quality: n(g.test_quality), reason: String(g.reason ?? "") },
      words,
      sections: body.length,
      questions: quiz.length,
    };
  } catch (e) {
    return fail(e);
  }
}

export async function setAutoGradeAction(on: boolean): Promise<{ ok: true } | Fail> {
  try {
    await requireDeveloper();
    await setAutoGrade(!!on);
    revalidatePath("/admin/dev/evals");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Grades up to four written lessons that have no grade yet. Click again for more. */
export async function gradeMissing(): Promise<{ graded: number; left: number } | Fail> {
  try {
    const me = await requireDeveloper();
    const db = createAdminClient();
    const [{ data: lessons }, { data: grades }] = await Promise.all([
      db.from("course_lessons").select("course_id, position").not("content", "is", null),
      db.from("lesson_grades").select("course_id, position"),
    ]);
    const done = new Set((grades ?? []).map((g) => `${g.course_id}/${g.position}`));
    const todo = (lessons ?? []).filter((l) => !done.has(`${l.course_id}/${l.position}`));
    const batch = todo.slice(0, 4);
    const results = await Promise.allSettled(
      batch.map((l) => gradeLesson({ courseId: l.course_id, position: l.position, userId: me.id })),
    );
    const graded = results.filter((r) => r.status === "fulfilled").length;
    const firstError = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
    revalidatePath("/admin/dev/evals");
    if (!graded && firstError) return fail(firstError.reason);
    return { graded, left: todo.length - graded };
  } catch (e) {
    return fail(e);
  }
}
