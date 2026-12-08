// Shared shapes and normalisers for the editors. Safe to import from client components.
import type { Block, Extra, Further, FurtherType, Resource, Source } from "./types";

export type Question = { q: string; options: string[]; answer: number; explain: string };
export type LessonDraft = {
  title: string;
  goal: string;
  minutes: number;
  resources: Resource[];
  body: Block[];
  extra: Extra;
  further: Further[];
  sources: Source[];
  quiz: Question[];
};
export type StationDraft = { title: string; goal: string; minutes: number; resources: Resource[] };
export type CourseDraft = {
  title: string;
  summary: string;
  topic: string;
  level: string;
  color: number;
  resources: Resource[];
  lessons: StationDraft[];
};

export const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
export const FURTHER_TYPES: FurtherType[] = ["book", "article", "video", "podcast", "course", "tool", "other"];

const s = (x: unknown, max = 6000) => (typeof x === "string" ? x.slice(0, max) : "");
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

export function cleanResources(a: unknown): Resource[] {
  return arr(a)
    .filter(obj)
    .map((r) => ({ title: s(r.title, 160).trim(), url: s(r.url, 500).trim(), note: s(r.note, 1500).trim() }))
    .filter((r) => r.title || r.url)
    .slice(0, 20);
}

export function cleanQuiz(a: unknown): Question[] {
  return arr(a)
    .filter(obj)
    .map((q) => {
      const raw = arr(q.options).map((o) => s(o, 300));
      const answer = Number(q.answer) | 0;
      const options: string[] = [];
      let ans = -1;
      raw.forEach((t, j) => {
        if (t.trim()) {
          if (j === answer) ans = options.length;
          options.push(t.trim());
        }
      });
      return { q: s(q.q, 500).trim(), options: options.slice(0, 6), answer: ans, explain: s(q.explain, 600).trim() };
    })
    .filter((q) => q.q && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)
    .slice(0, 20);
}

/** Problems that stop a test from saving, in plain words. Empty when it's fine. */
export function quizProblems(a: Question[]) {
  const probs: string[] = [];
  a.forEach((q, k) => {
    const filled = q.options.filter((o) => o.trim());
    if (!q.q.trim() || filled.length < 2) probs.push(`question ${k + 1} needs text and at least two options`);
    else if (!q.options[q.answer]?.trim()) probs.push(`question ${k + 1}’s correct answer is blank`);
  });
  if (!a.length) probs.push("add at least one question");
  return probs;
}

const BLOCKS = new Set(["p", "h", "list", "steps", "key", "example", "code", "diagram"]);

export function cleanBody(a: unknown): Block[] {
  return arr(a)
    .filter((b): b is Record<string, unknown> => obj(b) && BLOCKS.has(String(b.t)))
    .map((b) => {
      if (b.t === "list" || b.t === "steps")
        return { t: b.t, items: arr(b.items).map((x) => s(x, 600).trim()).filter(Boolean).slice(0, 14) } as Block;
      if (b.t === "example") return { t: "example", title: s(b.title, 140), text: s(b.text) } as Block;
      if (b.t === "diagram") return { t: "diagram", d: obj(b.d) ? b.d : {} } as Block;
      return { t: b.t, text: s(b.text) } as Block;
    })
    .filter((b) => !(["p", "h", "key", "code"].includes(b.t) && !("text" in b && b.text?.trim())))
    .slice(0, 80);
}

export function cleanExtra(x: unknown): Extra {
  const e = obj(x) ? x : {};
  return {
    title: s(e.title, 160).trim(),
    why: s(e.why, 500).trim(),
    text: s(e.text, 4000).trim(),
    points: arr(e.points).map((p) => s(p, 300).trim()).filter(Boolean).slice(0, 8),
  };
}

export function cleanFurther(a: unknown): Further[] {
  return arr(a)
    .filter(obj)
    .map((f) => ({
      type: (FURTHER_TYPES.includes(s(f.type) as FurtherType) ? s(f.type) : "other") as FurtherType,
      title: s(f.title, 200).trim(),
      author: s(f.author, 160).trim(),
      url: s(f.url, 500).trim(),
      why: s(f.why, 400).trim(),
    }))
    .filter((f) => f.title)
    .slice(0, 10);
}

export function cleanSources(a: unknown): Source[] {
  return arr(a)
    .filter(obj)
    .map((x) => ({
      title: s(x.title, 200).trim(),
      author: s(x.author, 160).trim(),
      year: s(x.year, 12).trim(),
      url: s(x.url, 500).trim(),
      note: s(x.note, 300).trim(),
    }))
    .filter((x) => x.title || x.url)
    .slice(0, 12);
}

export function cleanStations(a: unknown): StationDraft[] {
  return arr(a)
    .filter(obj)
    .map((l) => ({
      title: s(l.title, 140).trim() || "Untitled lesson",
      goal: s(l.goal, 300).trim(),
      minutes: Math.min(45, Math.max(3, Math.round(Number(l.minutes)) || 8)),
      resources: cleanResources(l.resources),
    }))
    .slice(0, 16);
}
