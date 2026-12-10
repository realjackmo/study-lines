"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCourseAdmin } from "@/lib/admin-data";
import { AiError, runClaude } from "@/lib/ai";
import { autoGradeOn, gradeLesson } from "@/lib/grading";
import { addLog } from "@/lib/logs";
import { examVars, furtherVars, lessonVars, outlineVars } from "@/lib/prompts";
import {
  cleanBody,
  cleanExtra,
  cleanFurther,
  cleanQuiz,
  cleanResources,
  cleanSources,
  cleanStations,
  LEVELS,
  type CourseDraft,
} from "@/lib/edit";
import type { Resource } from "@/lib/types";

type Fail = { error: string };
const fail = (e: unknown): Fail => {
  unstable_rethrow(e);
  if (e instanceof AiError) return { error: e.message };
  console.error("[ai]", e);
  return { error: "Something went wrong while Claude was writing. Try again." };
};
const ID = /^[a-z0-9]{1,40}$/;

/** Plans a course outline. Returns a draft for the New course form; nothing is saved yet. */
export async function planOutline(input: {
  topic: string;
  level: string;
  len: number;
  focus: string;
  resources: Resource[];
}): Promise<{ draft: CourseDraft } | Fail> {
  try {
    const me = await requireAdmin();
    const topic = String(input.topic ?? "").trim().slice(0, 160);
    if (!topic) return { error: "Enter a topic first." };
    const level = LEVELS.includes(input.level as (typeof LEVELS)[number]) ? input.level : "Beginner";
    const len = [4, 6, 8].includes(Number(input.len)) ? Number(input.len) : 6;
    const resources = cleanResources(input.resources);
    const focus = String(input.focus ?? "").trim().slice(0, 400);
    const { out } = await runClaude<{ title?: string; summary?: string; lessons?: unknown }>({
      key: "outline",
      vars: outlineVars({ topic, level, len, focus, resources }),
      maxTokens: 3000,
      userId: me.id,
    });
    const lessons = cleanStations(out.lessons);
    if (!lessons.length) throw new AiError("Claude’s outline came back empty. Try again.");
    return {
      draft: {
        title: String(out.title ?? topic).slice(0, 120),
        summary: String(out.summary ?? "").slice(0, 600),
        topic,
        level,
        color: Math.floor(Math.random() * 4),
        resources,
        lessons,
      },
    };
  } catch (e) {
    return fail(e);
  }
}

async function context(id: string) {
  const data = await getCourseAdmin(id);
  if (!data) throw new AiError("That course no longer exists.");
  const c = data.course;
  return {
    data,
    ctx: {
      title: c.title,
      summary: c.summary,
      level: c.level,
      focus: c.focus,
      resources: c.resources,
      lessons: data.lessons.map((l) => ({ title: l.title, goal: l.goal, resources: l.resources })),
    },
  };
}

const covered = (body: { t: string; text?: string }[]) =>
  body
    .filter((b) => b.t === "key" || b.t === "h")
    .map((b) => String(b.text ?? "").slice(0, 200))
    .join(" / ")
    .slice(0, 800);

/** Writes (or rewrites) one lesson with Claude and saves it with its test. */
export async function writeLesson(id: string, position: number): Promise<{ ok: true } | Fail> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id) || !Number.isInteger(position) || position < 0) return { error: "Unknown lesson." };
    const { data, ctx } = await context(id);
    const L = data.lessons[position];
    if (!L) return { error: "That lesson no longer exists." };
    const course = { id, title: data.course.title, position };
    const { out, traceId, version } = await runClaude<Record<string, unknown>>({
      key: "lesson",
      vars: lessonVars(ctx, position),
      maxTokens: 12000,
      userId: me.id,
      course,
    });
    const body = cleanBody(out.body);
    const quiz = cleanQuiz(out.quiz);
    if (!body.length || !quiz.length) throw new AiError("Claude’s lesson came back incomplete. Try again.");
    const content = {
      body,
      extra: cleanExtra(out.extra),
      further: cleanFurther(out.further),
      sources: cleanSources(out.sources),
    };
    const supabase = await createClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("course_lessons")
      .update({ content, generated_at: now, edited_at: null })
      .eq("course_id", id)
      .eq("position", position);
    if (error) throw new Error(error.message);
    const { error: qe } = await supabase.from("lesson_quizzes").upsert({ course_id: id, position, questions: quiz });
    if (qe) throw new Error(qe.message);
    await addLog(me.id, id, data.course.title, L.content ? "rewritten" : "written", `Lesson ${position + 1}: ${L.title}`, [
      `${body.length} sections, ${body.filter((b) => b.t === "diagram").length} diagrams`,
      `${quiz.length} test questions`,
      `${content.further.length} recommendations, ${content.sources.length} references`,
    ]);
    // Dev → Evals: grade the new lesson in the background, after the response is sent.
    after(async () => {
      try {
        if (await autoGradeOn())
          await gradeLesson({ courseId: id, position, userId: me.id, writerVersion: version, writerTraceId: traceId });
      } catch (e) {
        console.error("[evals] auto grade failed:", e instanceof Error ? e.message : e);
      }
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Replaces a lesson's "Take it further" recommendations with fresh suggestions from Claude. */
export async function suggestFurther(id: string, position: number): Promise<{ ok: true } | Fail> {
  try {
    const me = await requireAdmin();
    const { data, ctx } = await context(id);
    const L = data.lessons[position];
    if (!L?.content) return { error: "Write the lesson first." };
    const { out } = await runClaude<{ further?: unknown }>({
      key: "further",
      vars: furtherVars(ctx, position, covered(L.content.body)),
      maxTokens: 3000,
      userId: me.id,
      course: { id, title: data.course.title, position },
    });
    const further = cleanFurther(out.further);
    if (!further.length) throw new AiError("Claude didn’t suggest anything this time. Try again.");
    const supabase = await createClient();
    const { error } = await supabase
      .from("course_lessons")
      .update({ content: { ...L.content, further } })
      .eq("course_id", id)
      .eq("position", position);
    if (error) throw new Error(error.message);
    await addLog(me.id, id, data.course.title, "rewritten", `Lesson ${position + 1}: ${L.title}`, [
      `Take it further: ${further.length} recommendations suggested by Claude`,
    ]);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Writes (or rewrites) the final exam from what every lesson covered. */
export async function writeExam(id: string): Promise<{ ok: true } | Fail> {
  try {
    const me = await requireAdmin();
    const { data, ctx } = await context(id);
    const { out } = await runClaude<{ questions?: unknown }>({
      key: "exam",
      vars: examVars(ctx, data.lessons.map((l) => (l.content ? covered(l.content.body) : ""))),
      maxTokens: 6000,
      userId: me.id,
      course: { id, title: data.course.title },
    });
    const questions = cleanQuiz(out.questions);
    if (questions.length < 4) throw new AiError("Claude’s exam came back incomplete. Try again.");
    const supabase = await createClient();
    const { error } = await supabase.from("exams").upsert({ course_id: id, questions });
    if (error) throw new Error(error.message);
    await addLog(me.id, id, data.course.title, data.exam.length ? "rewritten" : "written", "Final exam", [
      `${questions.length} questions`,
    ]);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
