"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCourseAdmin } from "@/lib/admin-data";
import { addLog, diffLine, resourceDiff, setDiff, textChange } from "@/lib/logs";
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
  type LessonDraft,
  type Question,
} from "@/lib/edit";

export type SaveResult = { ok: true; id?: string } | { error: string };

const ID = /^[a-z0-9]{1,40}$/;
const fail = (e: unknown): SaveResult => {
  unstable_rethrow(e); // let redirect() from requireAdmin() through
  return { error: `That couldn’t be saved. ${e instanceof Error ? e.message : ""}`.trim() };
};
const q2 = (s: string) => `“${s.slice(0, 80)}”`;

function cleanCourse(d: CourseDraft) {
  return {
    title: String(d.title ?? "").trim().slice(0, 120),
    summary: String(d.summary ?? "").trim().slice(0, 600),
    topic: String(d.topic ?? "").trim().slice(0, 160),
    level: LEVELS.includes(d.level as (typeof LEVELS)[number]) ? d.level : "Beginner",
    color: Math.abs(Number(d.color) | 0) % 4,
    resources: cleanResources(d.resources),
    lessons: cleanStations(d.lessons),
  };
}

export async function createCourse(draft: CourseDraft): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    const c = cleanCourse(draft);
    if (!c.title) return { error: "The course needs a title." };
    if (!c.lessons.length) return { error: "Add at least one station." };
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("courses")
      .insert({
        title: c.title,
        summary: c.summary,
        topic: c.topic || c.title,
        level: c.level,
        color: c.color,
        resources: c.resources,
        status: "draft",
        created_by: me.id,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: le } = await supabase
      .from("course_lessons")
      .insert(c.lessons.map((l, i) => ({ course_id: data.id, position: i, ...l })));
    if (le) throw new Error(le.message);
    await addLog(me.id, data.id, c.title, "created", "Course", [
      `${c.lessons.length} stations planned`,
      ...c.resources.map((r) => `Added resource ${q2(r.title || r.url)} (whole course)`),
    ]);
    revalidatePath("/", "layout");
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e);
  }
}

export async function saveCourse(id: string, draft: CourseDraft): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id)) return { error: "Unknown course." };
    const cur = await getCourseAdmin(id);
    if (!cur) return { error: "That course no longer exists." };
    const c = cleanCourse(draft);
    if (!c.title) return { error: "The course needs a title." };
    if (!c.lessons.length) return { error: "A course needs at least one station." };

    const o = cur.course;
    const ch: string[] = [
      textChange("Title", o.title, c.title, true),
      textChange("Summary", o.summary, c.summary),
      o.level !== c.level ? `Level: ${o.level} → ${c.level}` : "",
      o.color !== c.color ? "Line colour changed" : "",
      ...resourceDiff(o.resources, c.resources, " (whole course)"),
    ];
    c.lessons.forEach((l, i) => {
      const a = cur.lessons[i];
      if (!a) return void ch.push(`Added station ${i + 1}: ${q2(l.title)}`);
      ch.push(
        a.title !== l.title ? `Lesson ${i + 1} title: ${q2(a.title)} → ${q2(l.title)}` : "",
        a.goal !== l.goal ? `Lesson ${i + 1} goal rewritten` : "",
        a.minutes !== l.minutes ? `Lesson ${i + 1} reading time: ${a.minutes} → ${l.minutes} min` : "",
        ...resourceDiff(a.resources, l.resources, ` (lesson ${i + 1})`),
      );
    });
    for (let i = c.lessons.length; i < cur.lessons.length; i++)
      ch.push(`Deleted station ${i + 1}: ${q2(cur.lessons[i].title)}`);
    const changes = ch.filter(Boolean);
    if (!changes.length) return { ok: true, id };

    const supabase = await createClient();
    const { error } = await supabase
      .from("courses")
      .update({
        title: c.title,
        summary: c.summary,
        topic: c.topic || o.topic,
        level: c.level,
        color: c.color,
        resources: c.resources,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    const { error: le } = await supabase
      .from("course_lessons")
      .upsert(c.lessons.map((l, i) => ({ course_id: id, position: i, ...l })));
    if (le) throw new Error(le.message);
    if (cur.lessons.length > c.lessons.length) {
      const { error: de } = await supabase
        .from("course_lessons")
        .delete()
        .eq("course_id", id)
        .gte("position", c.lessons.length);
      if (de) throw new Error(de.message);
    }
    const onlyResources = changes.every((x) => /^(Added|Deleted) resource/.test(x));
    await addLog(me.id, id, c.title, onlyResources ? "resources" : "edited", "Course details", changes);
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function setCourseStatus(id: string, publish: boolean): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id)) return { error: "Unknown course." };
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("courses")
      .update({
        status: publish ? "published" : "draft",
        ...(publish ? { published_at: new Date().toISOString() } : {}),
      })
      .eq("id", id)
      .select("title")
      .single();
    if (error) throw new Error(error.message);
    await addLog(me.id, id, data.title, publish ? "published" : "unpublished", "Course", [
      publish ? "Visible to employees" : "Hidden from employees",
    ]);
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCourse(id: string): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id)) return { error: "Unknown course." };
    const cur = await getCourseAdmin(id);
    if (!cur) return { ok: true };
    await addLog(me.id, id, cur.course.title, "deleted", "Course", [
      `Deleted ${q2(cur.course.title)} with ${cur.lessons.length} lessons`,
    ]);
    const supabase = await createClient();
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const J = (x: unknown) => JSON.stringify(x);
const key = (x: { title: string; url: string }) => `${x.title}|${x.url}`;

function listDiff<T extends { title: string; url: string }>(o: T[], n: T[], noun: string, edited: string) {
  const out: string[] = [];
  const so = new Set(o.map(key));
  const sn = new Set(n.map(key));
  let moved = 0;
  for (const x of n)
    if (!so.has(key(x))) {
      out.push(`Added ${noun} ${q2(x.title || x.url)}`);
      moved++;
    }
  for (const x of o)
    if (!sn.has(key(x))) {
      out.push(`Deleted ${noun} ${q2(x.title || x.url)}`);
      moved++;
    }
  if (!moved && J(o) !== J(n)) out.push(edited);
  return out;
}

export async function saveLesson(id: string, position: number, draft: LessonDraft): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id) || !Number.isInteger(position) || position < 0) return { error: "Unknown lesson." };
    const cur = await getCourseAdmin(id);
    const old = cur?.lessons[position];
    if (!cur || !old) return { error: "That lesson no longer exists." };

    const title = String(draft.title ?? "").trim().slice(0, 140);
    const goal = String(draft.goal ?? "").trim().slice(0, 300);
    const minutes = Math.min(45, Math.max(3, Math.round(Number(draft.minutes)) || old.minutes));
    if (!title) return { error: "The lesson needs a title." };
    const body = cleanBody(draft.body);
    if (!body.length) return { error: "Add some content before saving." };
    const quiz = cleanQuiz(draft.quiz);
    if (!quiz.length) return { error: "Add at least one complete test question." };
    const content = {
      body,
      extra: cleanExtra(draft.extra),
      further: cleanFurther(draft.further),
      sources: cleanSources(draft.sources),
    };
    const resources = cleanResources(draft.resources);

    const oc = old.content ?? { body: [], extra: cleanExtra({}), further: [], sources: [] };
    const changes = [
      old.title !== title ? `Title: ${q2(old.title)} → ${q2(title)}` : "",
      old.goal !== goal ? "Goal rewritten" : "",
      old.minutes !== minutes ? `Reading time: ${old.minutes} → ${minutes} min` : "",
      old.content ? diffLine("Content", setDiff(oc.body, body), "section") : `Written: ${body.length} sections`,
      J(cleanExtra(oc.extra)) !== J(content.extra) ? "Go deeper block rewritten" : "",
      ...listDiff(oc.further, content.further, "recommendation", "Recommendations edited"),
      ...listDiff(oc.sources, content.sources, "reference", "References edited"),
      ...resourceDiff(old.resources, resources, ""),
      diffLine("Test", setDiff(old.quiz, quiz), "question"),
    ].filter(Boolean);
    if (!changes.length) return { ok: true };

    const supabase = await createClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("course_lessons")
      .update({ title, goal, minutes, resources, content, edited_at: now })
      .eq("course_id", id)
      .eq("position", position);
    if (error) throw new Error(error.message);
    const { error: qe } = await supabase
      .from("lesson_quizzes")
      .upsert({ course_id: id, position, questions: quiz });
    if (qe) throw new Error(qe.message);
    await addLog(me.id, id, cur.course.title, "edited", `Lesson ${position + 1}: ${title}`, changes);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveExam(id: string, questions: Question[]): Promise<SaveResult> {
  try {
    const me = await requireAdmin();
    if (!ID.test(id)) return { error: "Unknown course." };
    const cur = await getCourseAdmin(id);
    if (!cur) return { error: "That course no longer exists." };
    const quiz = cleanQuiz(questions);
    if (!quiz.length) return { error: "Add at least one complete question." };
    const changes = [cur.exam.length ? diffLine("Questions", setDiff(cur.exam, quiz), "question") : `Prepared: ${quiz.length} questions`].filter(Boolean);
    if (!changes.length) return { ok: true };
    const supabase = await createClient();
    const { error } = await supabase.from("exams").upsert({ course_id: id, questions: quiz });
    if (error) throw new Error(error.message);
    await addLog(me.id, id, cur.course.title, "edited", "Final exam", changes);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
