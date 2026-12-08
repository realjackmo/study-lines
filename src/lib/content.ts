import type { Block, Extra, Further, FurtherType, LessonContent, Resource, Source } from "./types";

// Lesson content is JSON written by Claude and edited by admins. Normalise it before rendering,
// so a malformed field shows as missing rather than breaking the page.

const str = (x: unknown, max = 6000) =>
  typeof x === "string" ? x.slice(0, max) : typeof x === "number" && Number.isFinite(x) ? String(x) : "";
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

const BLOCKS = new Set(["p", "h", "list", "steps", "key", "example", "code", "diagram"]);
export const FURTHER_LABEL: Record<FurtherType, string> = {
  book: "Book",
  article: "Article",
  video: "Video",
  podcast: "Podcast",
  course: "Course",
  tool: "Tool",
  other: "Other",
};

export function normResources(a: unknown): Resource[] {
  return arr(a)
    .filter(obj)
    .slice(0, 20)
    .map((r) => ({ title: str(r.title, 160), url: str(r.url, 500), note: str(r.note, 1500) }))
    .filter((r) => r.title || r.url);
}

export function normContent(raw: unknown): LessonContent | null {
  if (!obj(raw)) return null;
  const body = arr(raw.body)
    .filter((b): b is Record<string, unknown> => obj(b) && BLOCKS.has(String(b.t)))
    .slice(0, 80) as Block[];
  if (!body.length) return null;
  const e = obj(raw.extra) ? raw.extra : {};
  const extra: Extra = {
    title: str(e.title, 160),
    why: str(e.why, 500),
    text: str(e.text, 4000),
    points: arr(e.points).map((p) => str(p, 300)).filter(Boolean).slice(0, 8),
  };
  const sources: Source[] = arr(raw.sources)
    .filter(obj)
    .map((s) => ({
      title: str(s.title, 200),
      author: str(s.author, 160),
      year: str(s.year, 12),
      url: str(s.url, 500),
      note: str(s.note, 300),
    }))
    .filter((s) => s.title || s.url)
    .slice(0, 12);
  const further: Further[] = arr(raw.further)
    .filter(obj)
    .map((f) => ({
      type: (str(f.type) in FURTHER_LABEL ? str(f.type) : "other") as FurtherType,
      title: str(f.title, 200),
      author: str(f.author, 160),
      url: str(f.url, 500),
      why: str(f.why, 400),
    }))
    .filter((f) => f.title)
    .slice(0, 10);
  return { body, extra, sources, further };
}

export const isHttps = (u: string) => /^https:\/\//i.test(u);
export function host(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u.slice(0, 80);
  }
}
