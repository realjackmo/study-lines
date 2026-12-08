/**
 * Imports courses, lessons, station tests and final exams from the Study Lines prototype.
 *
 *   1. In the prototype, open Admin → Courses and click "Export for the new app".
 *   2. npm run import -- path/to/study-lines-export.json
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (read from .env.local if present).
 * Safe to run more than once: rows are upserted by id. Learner progress is not imported, because
 * prototype users are Claude accounts, not Supabase accounts.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: rely on the environment
}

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
type Export = {
  app?: string;
  courses?: Record<string, ProtoCourse>;
  lessons?: Record<string, ProtoLesson>;
  exams?: Record<string, Question[]>;
};

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run import -- path/to/study-lines-export.json");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (for example in .env.local).");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8")) as Export;
if (data.app !== "study-lines" || !data.courses) {
  console.error("That file isn't a Study Lines export.");
  process.exit(1);
}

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

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  let nCourses = 0, nLessons = 0, nWritten = 0, nQuizzes = 0, nExams = 0;
  for (const [id, c] of Object.entries(data.courses!)) {
    if (!/^[a-z0-9]{1,40}$/.test(id) || !c?.title || !Array.isArray(c.lessons) || !c.lessons.length) {
      console.warn(`Skipping course "${id}": missing title or lessons.`);
      continue;
    }
    const status = c.status === "draft" ? "draft" : "published";
    const course = {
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
    };
    let r = await db.from("courses").upsert(course);
    if (r.error) throw new Error(`Course ${id}: ${r.error.message}`);
    nCourses++;

    // Remove stations past the end, in case the course got shorter since a previous import.
    r = await db.from("course_lessons").delete().eq("course_id", id).gte("position", c.lessons.length);
    if (r.error) throw new Error(`Course ${id}: ${r.error.message}`);

    for (const [i, l] of c.lessons.entries()) {
      const v = data.lessons?.[`${id}__${i}`];
      const written = !!v && Array.isArray(v.body) && v.body.length > 0;
      r = await db.from("course_lessons").upsert({
        course_id: id,
        position: i,
        title: l.title || `Lesson ${i + 1}`,
        goal: l.goal ?? "",
        minutes: Math.min(45, Math.max(3, Math.round(Number(l.minutes)) || 8)),
        resources: res(l.resources),
        content: written ? { body: v.body, extra: v.extra ?? {}, sources: v.sources ?? [], further: v.further ?? [] } : null,
        generated_at: written ? (ts(v.generatedAt) ?? new Date().toISOString()) : null,
        edited_at: written ? ts(v.editedAt) : null,
      });
      if (r.error) throw new Error(`Lesson ${id} #${i + 1}: ${r.error.message}`);
      nLessons++;
      if (written) nWritten++;
      const qs = quiz(v?.quiz);
      if (qs.length) {
        r = await db.from("lesson_quizzes").upsert({ course_id: id, position: i, questions: qs });
        if (r.error) throw new Error(`Test ${id} #${i + 1}: ${r.error.message}`);
        nQuizzes++;
      }
    }

    const ex = quiz(data.exams?.[id]);
    if (ex.length) {
      r = await db.from("exams").upsert({ course_id: id, questions: ex });
      if (r.error) throw new Error(`Exam ${id}: ${r.error.message}`);
      nExams++;
    }
    console.log(`✓ ${c.title} (${status})`);
  }
  console.log(
    `\nImported ${nCourses} courses, ${nLessons} stations (${nWritten} written), ${nQuizzes} station tests, ${nExams} final exams.`,
  );
}

main().catch((e) => {
  console.error(`Import stopped: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
