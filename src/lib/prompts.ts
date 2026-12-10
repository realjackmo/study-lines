// Claude's prompts. Each is a template with {{variables}}; the master copy lives in Langfuse
// (Dev → Prompts) and these built-in copies are the fallback when Langfuse is off or unreachable.
import type { Resource } from "./types";

type Station = { title: string; goal: string; resources: Resource[] };
export type CourseCtx = {
  title: string;
  summary: string;
  level: string;
  focus: string;
  resources: Resource[];
  lessons: Station[];
};
export type Vars = Record<string, string | number>;

export type PromptKey = "outline" | "lesson" | "further" | "exam" | "judge";

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};
const resTxt = (list: Resource[], label: string) =>
  list.length
    ? `${label}\n${list
        .map((r) => `- ${r.title || host(r.url)}${r.url ? ` (${r.url})` : ""}${r.note ? `\n  Team notes: ${r.note}` : ""}`)
        .join("\n")}\n`
    : "";

export const FUR_RULE = `- "further": 4–6 hand-picked resources that take the learner to the next level after this lesson, mixing types: at least one book, one YouTube video and one article or podcast where good ones exist (a course or tool also fits). Only real, well-known items you are confident exist: for a video give its exact title and the channel in "author"; for a podcast the show (and episode, if you are sure of it). Give a "url" only for a stable page you are certain of, never a guessed YouTube or podcast link; otherwise use an empty string and the page will offer a search. "why" says in one sentence what the learner gains from it.`;

export const PROMPTS: Record<PromptKey, { name: string; title: string; about: string; template: string }> = {
  outline: {
    name: "briefed-course-outline",
    title: "Course outline",
    about: "Plans the lessons of a new course. Used by New course → Plan with Claude.",
    template: `You are an expert curriculum designer. Plan a self-study course taught through short lessons, each followed by a quiz. It will be used to train employees.

Topic: {{topic}}
Learner level: {{level}}
Number of lessons: {{lessons}}
{{focus_line}}{{resources}}
Reply with only a JSON object:
{"title": string (max 48 characters), "summary": string (1–2 sentences on what the course covers and who it suits), "lessons": [{"title": string (max 60 characters), "goal": string (one sentence starting with a verb, e.g. "Understand…", "Learn to…"), "minutes": integer 6–14}]}

Rules: exactly {{lessons}} lessons; each builds on the previous; the first motivates the topic and sets up core vocabulary; the last applies or synthesises; no overlap between lessons; pitch everything at the {{level_lower}} level; where the team resources cover the topic, follow their approach.`,
  },
  lesson: {
    name: "briefed-lesson-writer",
    title: "Lesson writer",
    about: "Writes one lesson with its test. Used by Write lesson and Write all remaining lessons.",
    template: `You are an expert teacher writing one lesson of a self-study course for employees. The learner reads it on a phone or laptop, then takes a short test.

Course: {{course_title}}
Course summary: {{course_summary}}
Learner level: {{level}}
{{goal_line}}Course outline:
{{outline}}
{{course_resources}}{{lesson_resources}}
Write lesson {{lesson_number}}: "{{lesson_title}}". Goal: {{goal}}
Build on earlier lessons without repeating them, and don't teach later lessons' material. You cannot open links: use the resource titles, the team notes and your own knowledge, and where the team notes give specifics (their process, terms, examples), follow them.

Reply with only one JSON object of this shape:
{"body":[Block,...],"extra":{"title":string,"why":string,"text":string,"points":[string,...]},"quiz":[{"q":string,"options":[string,string,string,string],"answer":integer 0-3,"explain":string}],"sources":[{"title":string,"author":string,"year":string,"url":string,"note":string}],"further":[{"type":"book"|"article"|"video"|"podcast"|"course"|"tool","title":string,"author":string,"url":string,"why":string}]}

Block is one of:
{"t":"p","text":string}  a paragraph of 2–5 sentences
{"t":"h","text":string}  a short subheading
{"t":"list","items":[string,...]}
{"t":"steps","items":[string,...]}  an ordered process
{"t":"key","text":string}  the single most important idea, once per lesson
{"t":"example","title":string,"text":string}  a concrete worked example
{"t":"code","text":string}  only for programming topics
{"t":"diagram","d":Diagram}

Diagram is one of these (each also has "title" and a one-sentence "caption"; labels at most 4 words, notes at most 10 words):
{"kind":"flow","steps":[{"label":string,"note":string},...]}  2–5 steps in order
{"kind":"cycle","steps":[{"label":string,"note":string},...]}  3–5 steps that repeat
{"kind":"layers","layers":[{"label":string,"note":string},...]}  2–6 stacked levels, top first
{"kind":"compare","left":{"title":string,"items":[string,...]},"right":{"title":string,"items":[string,...]}}
{"kind":"bars","unit":string,"items":[{"label":string,"value":number},...]}  accurate numbers only; say in the caption if illustrative
{"kind":"tokens","items":[{"text":string,"sub":string},...]}  a sequence of small pieces; sub optional
{"kind":"tree","root":string,"children":[{"label":string,"items":[string,...]},...]}  2–5 branches

Rules:
- 700–1,100 words in the body. Open with why this matters; end with a "Recap" subheading and a short list.
- Include 1–2 diagrams where a picture explains a structure, process or comparison better than words; none if it wouldn't help.
- Text may use **bold** and \`code\`; no other markdown and no headings inside text.
- "extra" is an optional "go deeper" section beyond the lesson: history, a deeper mechanism, an edge case or a practical application (150–300 words in "text", paragraphs separated by a blank line, plus 2–4 short "points"). "why" tells the learner in 1–2 sentences what they gain by reading it.
- Exactly 4 quiz questions testing understanding of this lesson, not trivia. Wrong options must be plausible. Never refer to options by letter. "explain" says in 1–2 sentences why the right answer is right.
- "sources": 2–5 references you actually drew on: any team resources above that you used (keep their URLs), plus well-established books, papers, official documentation or standards you are confident exist. Give a "url" only for a stable, canonical page you are sure of, otherwise an empty string. Never invent a reference. "note" says what it informed, in under 12 words.
${FUR_RULE}
- Be accurate. If something is debated or uncertain, say so.`,
  },
  further: {
    name: "briefed-further-resources",
    title: "Take it further",
    about: "Suggests books, videos and articles after a lesson. Used by Suggest resources.",
    template: `You are an expert teacher. A learner at the {{level_lower}} level has just finished lesson {{lesson_number}} of the course "{{course_title}}": "{{lesson_title}}" (goal: {{goal}}). It covered: {{covered}}

Recommend resources that move them to the next level on this lesson's topic. Reply with only a JSON object: {"further":[{"type":"book"|"article"|"video"|"podcast"|"course"|"tool","title":string,"author":string,"url":string,"why":string}]}

Rules:
${FUR_RULE}`,
  },
  exam: {
    name: "briefed-final-exam",
    title: "Final exam",
    about: "Writes the final exam from what every lesson covered. Used by Write exam.",
    template: `Write the final exam for a self-study course an employee has just completed.

Course: {{course_title}}
Summary: {{course_summary}}
Learner level: {{level}}
Lessons:
{{lessons}}

Reply with only a JSON object: {"questions":[{"q":string,"options":[string,string,string,string],"answer":integer 0-3,"explain":string}]}

Rules: exactly {{questions}} multiple-choice questions spread across all lessons; at least 3 connect ideas from different lessons or apply them to a new situation; test understanding rather than trivia; wrong options must be plausible; never refer to options by letter; "explain" says in 1–2 sentences why the right answer is right; be accurate.`,
  },
  judge: {
    name: "briefed-lesson-judge",
    title: "Lesson grader",
    about: "Scores a written lesson for accuracy, clarity and test quality. Used by Evals.",
    template: `You are reviewing one lesson of a self-study course for employees. An AI wrote it; grade it honestly. Most good lessons earn a 4; keep 5 for excellent work.

Course: {{course_title}}
Learner level: {{level}}
Lesson {{lesson_number}}: "{{lesson_title}}"
Goal: {{goal}}

Lesson text:
{{lesson_text}}

Test questions (the correct answer is marked with *):
{{quiz}}

Score each from 1 (poor) to 5 (excellent):
- accuracy: the facts are correct and nothing is misleading; uncertain or debated points are flagged
- clarity: easy to follow at this learner level, well paced, with useful examples; it meets the goal
- test_quality: the questions test understanding of this lesson, each has one clearly correct answer, and the wrong options are plausible

Reply with only a JSON object: {"accuracy":integer,"clarity":integer,"test_quality":integer,"reason":string}
"reason" is one sentence under 25 words naming the main strength or weakness.`,
  },
};

export const PROMPT_KEYS = Object.keys(PROMPTS) as PromptKey[];

/** Fills {{name}} placeholders; unknown names are left as they are. */
export function compile(template: string, vars: Vars) {
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** The {{variables}} a template uses, in order of first use. */
export function variablesIn(template: string) {
  return [...new Set([...template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]))];
}

export function outlineVars(o: { topic: string; level: string; len: number; focus: string; resources: Resource[] }): Vars {
  return {
    topic: o.topic,
    level: o.level,
    level_lower: o.level.toLowerCase(),
    lessons: o.len,
    focus_line: o.focus ? `What the learner should be able to do at the end: ${o.focus}\n` : "",
    resources: resTxt(
      o.resources,
      "Resources the team recommends building the course on (you cannot open links; use the titles, the team notes and your own knowledge):",
    ),
  };
}

export function lessonVars(c: CourseCtx, i: number): Vars {
  const L = c.lessons[i];
  return {
    course_title: c.title,
    course_summary: c.summary,
    level: c.level,
    goal_line: c.focus ? `Learner's goal: ${c.focus}\n` : "",
    outline: c.lessons.map((l, k) => `${k + 1}. ${l.title}: ${l.goal}`).join("\n"),
    course_resources: resTxt(c.resources, "Resources the team recommends for the whole course:"),
    lesson_resources: resTxt(L.resources, "Resources the team recommends for this lesson:"),
    lesson_number: i + 1,
    lesson_title: L.title,
    goal: L.goal,
  };
}

export function furtherVars(c: CourseCtx, i: number, covered: string): Vars {
  const L = c.lessons[i];
  return {
    level_lower: c.level.toLowerCase(),
    lesson_number: i + 1,
    course_title: c.title,
    lesson_title: L.title,
    goal: L.goal,
    covered,
  };
}

export function examVars(c: CourseCtx, covered: string[]): Vars {
  return {
    course_title: c.title,
    course_summary: c.summary,
    level: c.level,
    lessons: c.lessons
      .map((l, i) => `${i + 1}. ${l.title}: ${l.goal}${covered[i] ? `\n   Covered: ${covered[i]}` : ""}`)
      .join("\n"),
    questions: Math.min(12, Math.max(8, c.lessons.length * 2)),
  };
}

type Block = { t: string; text?: string; title?: string; items?: unknown[]; d?: { title?: string; caption?: string } };
type Question = { q: string; options: string[]; answer: number };

/** A written lesson as plain text, for the grader. */
export function lessonText(body: Block[]) {
  return body
    .map((b) => {
      if (b.t === "h") return `## ${b.text ?? ""}`;
      if (b.t === "list" || b.t === "steps") return (b.items ?? []).map((x, k) => `${b.t === "steps" ? `${k + 1}.` : "-"} ${String(x)}`).join("\n");
      if (b.t === "key") return `Key idea: ${b.text ?? ""}`;
      if (b.t === "example") return `Example: ${b.title ?? ""}\n${b.text ?? ""}`;
      if (b.t === "diagram") return `[Diagram: ${b.d?.title ?? ""}. ${b.d?.caption ?? ""}]`;
      return b.text ?? "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function judgeVars(o: {
  courseTitle: string;
  level: string;
  position: number;
  title: string;
  goal: string;
  body: Block[];
  quiz: Question[];
}): Vars {
  return {
    course_title: o.courseTitle,
    level: o.level,
    lesson_number: o.position + 1,
    lesson_title: o.title,
    goal: o.goal,
    lesson_text: lessonText(o.body),
    quiz: o.quiz
      .map((q, k) => `${k + 1}. ${q.q}\n${q.options.map((op, j) => `   ${j === q.answer ? "*" : " "} ${op}`).join("\n")}`)
      .join("\n"),
  };
}
