import type { SupabaseClient } from "@supabase/supabase-js";

// Imports the Study Lines prototype export (Admin → Courses → "Export for the new app").
// Used by the admin Import page (as the signed-in admin, through RLS) and by scripts/import-prototype.ts
// (with the secret key). Safe to repeat: rows are upserted by id. Learner progress isn't imported.

type Res = { title?: string; url?: string; note?: string };
type ProtoCourse = {
  title?: string;
  summary?: string;
  topic?: string;
  level?: string;
  focus?: string;
  color?: number;
  status?: string;
  resources?: Res[];
  lessons?: { title?: string; goal?: string; minutes?: number; resources?: Res[] }[];
  createdAt?: number;
  publishedAt?: number;
};
type Question = { q?: string; options?: string[]; answer?: number; explain?: string };
type ProtoLesson = {
  body?: unknown[];
  extra?: unknown;
  sources?: unknown[];
  further?: unknown[];
  quiz?: Question[];
  generatedAt?: number;
  editedAt?: number;
};
export type PrototypeExport = {
  app?: string;
  courses?: Record<string, ProtoCourse>;
  lessons?: Record<string, ProtoLesson>;
  exams?: Record<string, Question[]>;
};

export type ImportSummary = {
  courses: number;
  stations: number;
  written: number;
  tests: number;
  exams: number;
  lines: string[];
};

const ts = (n?: number) => (n && Number.isFinite(n) ? new Date(n).toISOString() : null);
const res = (a?: Res[]) =>
  (Array.isArray(a) ? a : [])
    .map((r) => ({ title: String(r?.title ?? ""), url: String(r?.url ?? ""), note: String(r?.note ?? "") }))
    .filter((r) => r.title || r.url);
const quiz = (a?: Question[]) =>
  (Array.isArray(a) ? a : [])
    .map((x) => ({
      q: String(x?.q ?? ""),
      options: (Array.isArray(x?.options) ? x.options : []).map(String).filter(Boolean).slice(0, 6),
      answer: Number(x?.answer) | 0,
      explain: String(x?.explain ?? ""),
    }))
    .filter((x) => x.q && x.options.length >= 2 && x.answer >= 0 && x.answer < x.options.length);

export function parseExport(text: string): PrototypeExport {
  let data: PrototypeExport;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (!data || data.app !== "study-lines" || !data.courses || typeof data.courses !== "object")
    throw new Error("That file isn't a Study Lines export.");
  return data;
}

export async function importExport(db: SupabaseClient, data: PrototypeExport): Promise<ImportSummary> {
  const s: ImportSummary = { courses: 0, stations: 0, written: 0, tests: 0, exams: 0, lines: [] };
  const check = (r: { error: { message: string } | null }, what: string) => {
    if (r.error) throw new Error(`${what}: ${r.error.message}`);
  };

  for (const [id, c] of Object.entries(data.courses ?? {})) {
    if (!/^[a-z0-9]{1,40}$/.test(id) || !c?.title || !Array.isArray(c.lessons) || !c.lessons.length) {
      s.lines.push(`Skipped "${id}": missing title or lessons.`);
      continue;
    }
    const status = c.status === "draft" ? "draft" : "published";
    check(
      await db.from("courses").upsert({
        id,
        title: c.title,
        summary: c.summary ?? "",
        topic: c.topic ?? "",
        level: c.level ?? "Beginner",
        focus: c.focus ?? "",
        color: Math.abs(Number(c.color) | 0) % 4,
        status,
        resources: res(c.resources),
        created_at: ts(c.createdAt) ?? new Date().toISOString(),
        published_at: status === "published" ? (ts(c.publishedAt) ?? ts(c.createdAt)) : null,
      }),
      `Course ${c.title}`,
    );
    s.courses++;

    // Drop stations past the end, in case the course got shorter since an earlier import.
    check(
      await db.from("course_lessons").delete().eq("course_id", id).gte("position", c.lessons.length),
      `Course ${c.title}`,
    );

    for (const [i, l] of c.lessons.entries()) {
      const v = data.lessons?.[`${id}__${i}`];
      const written = !!v && Array.isArray(v.body) && v.body.length > 0;
      check(
        await db.from("course_lessons").upsert({
          course_id: id,
          position: i,
          title: l?.title || `Lesson ${i + 1}`,
          goal: l?.goal ?? "",
          minutes: Math.min(45, Math.max(3, Math.round(Number(l?.minutes)) || 8)),
          resources: res(l?.resources),
          content: written ? { body: v.body, extra: v.extra ?? {}, sources: v.sources ?? [], further: v.further ?? [] } : null,
          generated_at: written ? (ts(v.generatedAt) ?? new Date().toISOString()) : null,
          edited_at: written ? ts(v.editedAt) : null,
        }),
        `${c.title}, lesson ${i + 1}`,
      );
      s.stations++;
      if (written) s.written++;
      const qs = quiz(v?.quiz);
      if (qs.length) {
        check(
          await db.from("lesson_quizzes").upsert({ course_id: id, position: i, questions: qs }),
          `${c.title}, test ${i + 1}`,
        );
        s.tests++;
      }
    }

    const ex = quiz(data.exams?.[id]);
    if (ex.length) {
      check(await db.from("exams").upsert({ course_id: id, questions: ex }), `${c.title}, exam`);
      s.exams++;
    }
    s.lines.push(`${c.title} (${status})`);
  }
  return s;
}
