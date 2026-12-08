// Prompts for Claude, ported from the prototype (outlinePrompt, lessonPrompt, furtherPrompt, examPrompt).
import type { Resource } from "./types";

type Station = { title: string; goal: string; resources: Resource[] };
type CourseCtx = { title: string; summary: string; level: string; focus: string; resources: Resource[]; lessons: Station[] };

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

export function outlinePrompt(o: { topic: string; level: string; len: number; focus: string; resources: Resource[] }) {
  return `You are an expert curriculum designer. Plan a self-study course taught through short lessons, each followed by a quiz. It will be used to train employees.

Topic: ${o.topic}
Learner level: ${o.level}
Number of lessons: ${o.len}
${o.focus ? `What the learner should be able to do at the end: ${o.focus}\n` : ""}${resTxt(o.resources, "Resources the team recommends building the course on (you cannot open links; use the titles, the team notes and your own knowledge):")}
Reply with only a JSON object:
{"title": string (max 48 characters), "summary": string (1–2 sentences on what the course covers and who it suits), "lessons": [{"title": string (max 60 characters), "goal": string (one sentence starting with a verb, e.g. "Understand…", "Learn to…"), "minutes": integer 6–14}]}

Rules: exactly ${o.len} lessons; each builds on the previous; the first motivates the topic and sets up core vocabulary; the last applies or synthesises; no overlap between lessons; pitch everything at the ${o.level.toLowerCase()} level; where the team resources cover the topic, follow their approach.`;
}

export const FUR_RULE = `- "further": 4–6 hand-picked resources that take the learner to the next level after this lesson, mixing types: at least one book, one YouTube video and one article or podcast where good ones exist (a course or tool also fits). Only real, well-known items you are confident exist: for a video give its exact title and the channel in "author"; for a podcast the show (and episode, if you are sure of it). Give a "url" only for a stable page you are certain of, never a guessed YouTube or podcast link; otherwise use an empty string and the page will offer a search. "why" says in one sentence what the learner gains from it.`;

export function lessonPrompt(c: CourseCtx, i: number) {
  const L = c.lessons[i];
  return `You are an expert teacher writing one lesson of a self-study course for employees. The learner reads it on a phone or laptop, then takes a short test.

Course: ${c.title}
Course summary: ${c.summary}
Learner level: ${c.level}
${c.focus ? `Learner's goal: ${c.focus}\n` : ""}Course outline:
${c.lessons.map((l, k) => `${k + 1}. ${l.title}: ${l.goal}`).join("\n")}
${resTxt(c.resources, "Resources the team recommends for the whole course:")}${resTxt(L.resources, "Resources the team recommends for this lesson:")}
Write lesson ${i + 1}: "${L.title}". Goal: ${L.goal}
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
- Be accurate. If something is debated or uncertain, say so.`;
}

export function furtherPrompt(c: CourseCtx, i: number, covered: string) {
  const L = c.lessons[i];
  return `You are an expert teacher. A learner at the ${c.level.toLowerCase()} level has just finished lesson ${i + 1} of the course "${c.title}": "${L.title}" (goal: ${L.goal}). It covered: ${covered}

Recommend resources that move them to the next level on this lesson's topic. Reply with only a JSON object: {"further":[{"type":"book"|"article"|"video"|"podcast"|"course"|"tool","title":string,"author":string,"url":string,"why":string}]}

Rules:
${FUR_RULE}`;
}

export function examPrompt(c: CourseCtx, covered: string[]) {
  const nq = Math.min(12, Math.max(8, c.lessons.length * 2));
  return `Write the final exam for a self-study course an employee has just completed.

Course: ${c.title}
Summary: ${c.summary}
Learner level: ${c.level}
Lessons:
${c.lessons.map((l, i) => `${i + 1}. ${l.title}: ${l.goal}${covered[i] ? `\n   Covered: ${covered[i]}` : ""}`).join("\n")}

Reply with only a JSON object: {"questions":[{"q":string,"options":[string,string,string,string],"answer":integer 0-3,"explain":string}]}

Rules: exactly ${nq} multiple-choice questions spread across all lessons; at least 3 connect ideas from different lessons or apply them to a new situation; test understanding rather than trivia; wrong options must be plausible; never refer to options by letter; "explain" says in 1–2 sentences why the right answer is right; be accurate.`;
}
