// Metro line colours. A course's `color` (0–3) picks one.
// Signal brand: each course line gets one of these. light-dark() swaps to a brighter variant in dark mode.
export const PAL = [
  { c: "light-dark(#0E3B2E, #C8F169)", on: "light-dark(#C8F169, #0E3B2E)", n: "Evergreen", swatch: "#0E3B2E" },
  { c: "light-dark(#C8432B, #FF8A6B)", on: "light-dark(#FFFFFF, #2A0E06)", n: "Coral", swatch: "#C8432B" },
  { c: "light-dark(#0F7B6C, #5FD8BD)", on: "light-dark(#FFFFFF, #04241D)", n: "Teal", swatch: "#0F7B6C" },
  { c: "light-dark(#4146D8, #A9ACFF)", on: "light-dark(#FFFFFF, #0E1036)", n: "Indigo", swatch: "#4146D8" },
] as const;
export const pal = (color: number) => PAL[Math.abs(color | 0) % PAL.length];
/** Inline style that sets the line colour CSS variables used by .lc, .pill, .btn.c and friends. */
export const lineStyle = (color: number) => {
  const p = pal(color);
  return { "--c": p.c, "--on": p.on } as React.CSSProperties;
};

// Pass marks. Keep in sync with submit_quiz() in the migration.
export const PASS = 0.75;
export const EXAM_PASS = 0.8;

export type Role = "admin" | "employee";

export type Resource = { title: string; url: string; note: string };

export type Course = {
  id: string;
  title: string;
  summary: string;
  topic: string;
  level: string;
  focus: string;
  color: number;
  status: "draft" | "published";
  resources: Resource[];
  created_at: string;
  published_at: string | null;
};

export type LessonRow = {
  course_id: string;
  position: number;
  title: string;
  goal: string;
  minutes: number;
  resources: Resource[];
  generated_at: string | null;
  edited_at: string | null;
};

export type Result = {
  course_id: string;
  position?: number;
  best: number;
  last: number;
  total: number;
  tries: number;
  passed: boolean;
  updated_at: string;
};

// ----- lesson content (course_lessons.content) -----
export type DiagramStep = string | { label?: string; text?: string; note?: string };
export type Diagram = {
  kind?: string;
  title?: string;
  caption?: string;
  steps?: DiagramStep[];
  layers?: DiagramStep[];
  left?: { title?: string; items?: string[] };
  right?: { title?: string; items?: string[] };
  items?: unknown[];
  unit?: string;
  root?: string;
  children?: { label?: string; text?: string; items?: string[] }[];
};
export type Block =
  | { t: "p" | "h" | "key" | "code"; text?: string }
  | { t: "list" | "steps"; items?: string[] }
  | { t: "example"; title?: string; text?: string }
  | { t: "diagram"; d?: Diagram };

export type Source = { title: string; author: string; year: string; url: string; note: string };
export type FurtherType = "book" | "article" | "video" | "podcast" | "course" | "tool" | "other";
export type Further = { type: FurtherType; title: string; author: string; url: string; why: string };
export type Extra = { title: string; why: string; text: string; points: string[] };
export type LessonContent = { body: Block[]; extra: Extra; sources: Source[]; further: Further[] };

/** A test question as employees receive it from get_quiz(): no answer. */
export type QuizQuestion = { q: string; options: string[] };
export type QuizFeedback = { answer: number; explain: string; correct: boolean };
export type QuizResult = { score: number; total: number; passed: boolean; passedEver: boolean; feedback: QuizFeedback[] };
