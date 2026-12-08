"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DiagramView } from "@/components/lesson-body";
import { saveExam, saveLesson } from "@/app/actions/courses";
import { FURTHER_LABEL } from "@/lib/content";
import { FURTHER_TYPES, quizProblems, type LessonDraft, type Question } from "@/lib/edit";
import type { Block, Diagram, Further, Source } from "@/lib/types";

// Lesson and exam editor, ported from the prototype's editor(): blocks, Go deeper, Take it further,
// references and the test. With quizOnly it edits just the final exam's questions.

const TN: Record<Block["t"], string> = {
  p: "Paragraph",
  h: "Subheading",
  list: "List",
  steps: "Numbered steps",
  key: "Key idea",
  example: "Example",
  code: "Code",
  diagram: "Diagram",
};
const NEW: Record<Block["t"], () => Block> = {
  p: () => ({ t: "p", text: "" }),
  h: () => ({ t: "h", text: "" }),
  list: () => ({ t: "list", items: [""] }),
  steps: () => ({ t: "steps", items: [""] }),
  key: () => ({ t: "key", text: "" }),
  example: () => ({ t: "example", title: "", text: "" }),
  code: () => ({ t: "code", text: "" }),
  diagram: () => ({
    t: "diagram",
    d: { kind: "flow", title: "New diagram", caption: "", steps: [{ label: "Step one", note: "" }, { label: "Step two", note: "" }] },
  }),
};
const blankQ = (): Question => ({ q: "", options: ["", "", "", ""], answer: 0, explain: "" });
const pad = (q: Question[]) =>
  q.map((x) => ({ ...x, options: [...x.options, "", "", "", ""].slice(0, Math.max(4, x.options.length)) }));

type Props = { courseId: string; back: string } & (
  | { quizOnly?: false; position: number; initial: LessonDraft }
  | { quizOnly: true; initialQuiz: Question[] }
);

export function LessonEditor(props: Props) {
  const router = useRouter();
  const [L, setL] = useState<LessonDraft>(() =>
    props.quizOnly
      ? { title: "", goal: "", minutes: 8, resources: [], body: [], extra: { title: "", why: "", text: "", points: [] }, further: [], sources: [], quiz: pad(props.initialQuiz.length ? props.initialQuiz : [blankQ()]) }
      : { ...props.initial, quiz: pad(props.initial.quiz.length ? props.initial.quiz : [blankQ()]) },
  );
  const [addType, setAddType] = useState<Block["t"]>("p");
  const [msg, setMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [badJson, setBadJson] = useState<Record<number, boolean>>({});
  const [pending, start] = useTransition();

  const set = (patch: Partial<LessonDraft>) => {
    setL((cur) => ({ ...cur, ...patch }));
    setDirty(true);
  };
  const setBlock = (i: number, b: Block) => set({ body: L.body.map((x, k) => (k === i ? b : x)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= L.body.length) return;
    const body = [...L.body];
    [body[i], body[j]] = [body[j], body[i]];
    set({ body });
  };
  const setQ = (i: number, patch: Partial<Question>) => set({ quiz: L.quiz.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const setF = (i: number, patch: Partial<Further>) => set({ further: L.further.map((f, k) => (k === i ? { ...f, ...patch } : f)) });
  const setS = (i: number, patch: Partial<Source>) => set({ sources: L.sources.map((x, k) => (k === i ? { ...x, ...patch } : x)) });

  const save = () =>
    start(async () => {
      const probs = quizProblems(L.quiz);
      if (!props.quizOnly && !L.title.trim()) probs.unshift("the lesson needs a title");
      if (Object.values(badJson).some(Boolean)) probs.push("fix the diagram data marked in red");
      if (probs.length) return setMsg(`Can’t save yet: ${probs.join("; ")}.`);
      setMsg("Saving…");
      const r = props.quizOnly ? await saveExam(props.courseId, L.quiz) : await saveLesson(props.courseId, props.position, L);
      if ("error" in r) return setMsg(r.error);
      setDirty(false);
      router.push(props.back);
    });

  return (
    <div>
      {!props.quizOnly && (
        <>
          <div className="ed-sec">
            <h2>Lesson</h2>
            <div className="ed-b">
              <input className="fi" placeholder="Lesson title" aria-label="Lesson title" value={L.title} onChange={(e) => set({ title: e.target.value })} />
              <textarea className="fi" rows={2} placeholder="Goal: one sentence" aria-label="Goal" value={L.goal} onChange={(e) => set({ goal: e.target.value })} />
            </div>
          </div>

          <div className="ed-sec">
            <h2>Content</h2>
            <p className="mute sm">Edit, reorder or remove blocks. **bold** and `code` work inside text.</p>
            {L.body.map((b, i) => (
              <div className="ed-b" key={i}>
                <div className="ed-h">
                  <span>{TN[b.t]}</span>
                  <span>
                    <button type="button" className="ib" aria-label="Move up" onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="ib" aria-label="Move down" onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="ib" aria-label="Delete block" onClick={() => set({ body: L.body.filter((_, k) => k !== i) })}>✕</button>
                  </span>
                </div>
                <BlockFields b={b} onChange={(nb) => setBlock(i, nb)} onBad={(bad) => setBadJson({ ...badJson, [i]: bad })} />
              </div>
            ))}
            <div className="acts">
              <select className="fi" style={{ width: "auto" }} aria-label="Block type" value={addType} onChange={(e) => setAddType(e.target.value as Block["t"])}>
                {(Object.keys(TN) as Block["t"][]).map((t) => (
                  <option key={t} value={t}>{TN[t]}</option>
                ))}
              </select>
              <button type="button" className="btn gh" onClick={() => set({ body: [...L.body, NEW[addType]()] })}>Add block</button>
            </div>
          </div>

          <div className="ed-sec">
            <h2>Go deeper block</h2>
            <div className="ed-b">
              <input className="fi" placeholder="Title" aria-label="Go deeper title" value={L.extra.title} onChange={(e) => set({ extra: { ...L.extra, title: e.target.value } })} />
              <textarea className="fi" rows={2} placeholder="Why read this: what the learner gains" aria-label="Why read this" value={L.extra.why} onChange={(e) => set({ extra: { ...L.extra, why: e.target.value } })} />
              <textarea className="fi" rows={6} placeholder="Text (blank line between paragraphs)" aria-label="Go deeper text" value={L.extra.text} onChange={(e) => set({ extra: { ...L.extra, text: e.target.value } })} />
              <span className="lbl2">Key points, one per line</span>
              <textarea className="fi" rows={3} aria-label="Key points" value={L.extra.points.join("\n")} onChange={(e) => set({ extra: { ...L.extra, points: e.target.value.split("\n") } })} />
            </div>
          </div>

          <div className="ed-sec">
            <h2>Take it further</h2>
            <p className="mute sm">
              Books, articles, YouTube videos, podcasts, courses or tools that take learners to the next level. Leave the
              link empty to show a search link instead.
            </p>
            {L.further.map((f, i) => (
              <div className="ed-b" key={i}>
                <div className="ed-h">
                  <span>Recommendation {i + 1}</span>
                  <span>
                    <button type="button" className="ib" aria-label="Remove recommendation" onClick={() => set({ further: L.further.filter((_, k) => k !== i) })}>✕</button>
                  </span>
                </div>
                <div className="radd" style={{ margin: 0 }}>
                  <select className="fi" aria-label="Type" value={f.type} onChange={(e) => setF(i, { type: e.target.value as Further["type"] })}>
                    {FURTHER_TYPES.map((t) => (
                      <option key={t} value={t}>{FURTHER_LABEL[t]}</option>
                    ))}
                  </select>
                  <input className="fi" placeholder="Title" aria-label="Title" value={f.title} onChange={(e) => setF(i, { title: e.target.value })} />
                </div>
                <div className="radd" style={{ margin: 0 }}>
                  <input className="fi" placeholder="Author, channel or show" aria-label="Author" value={f.author} onChange={(e) => setF(i, { author: e.target.value })} />
                  <input className="fi" placeholder="https://… (optional)" aria-label="Link" value={f.url} onChange={(e) => setF(i, { url: e.target.value })} />
                </div>
                <input className="fi" placeholder="What the learner gains from it" aria-label="Why" value={f.why} onChange={(e) => setF(i, { why: e.target.value })} />
              </div>
            ))}
            <button type="button" className="btn gh" onClick={() => set({ further: [...L.further, { type: "book", title: "", author: "", url: "", why: "" }] })}>
              Add recommendation
            </button>
          </div>

          <div className="ed-sec">
            <h2>References used to write it</h2>
            <p className="mute sm">Shown under “Sources” after the lesson. Check references and fix or remove any that are wrong.</p>
            {L.sources.map((x, i) => (
              <div className="ed-b" key={i}>
                <div className="ed-h">
                  <span>Reference {i + 1}</span>
                  <span>
                    <button type="button" className="ib" aria-label="Remove reference" onClick={() => set({ sources: L.sources.filter((_, k) => k !== i) })}>✕</button>
                  </span>
                </div>
                <input className="fi" placeholder="Title" aria-label="Title" value={x.title} onChange={(e) => setS(i, { title: e.target.value })} />
                <div className="radd" style={{ margin: 0 }}>
                  <input className="fi" placeholder="Author or publisher" aria-label="Author" value={x.author} onChange={(e) => setS(i, { author: e.target.value })} />
                  <input className="fi" placeholder="Year" aria-label="Year" value={x.year} onChange={(e) => setS(i, { year: e.target.value })} />
                </div>
                <input className="fi" placeholder="https://… (optional)" aria-label="Link" value={x.url} onChange={(e) => setS(i, { url: e.target.value })} />
                <input className="fi" placeholder="What it informed" aria-label="Note" value={x.note} onChange={(e) => setS(i, { note: e.target.value })} />
              </div>
            ))}
            <button type="button" className="btn gh" onClick={() => set({ sources: [...L.sources, { title: "", author: "", year: "", url: "", note: "" }] })}>
              Add reference
            </button>
          </div>
        </>
      )}

      <div className="ed-sec">
        <h2>{props.quizOnly ? "Exam questions" : "Station test"}</h2>
        <p className="mute sm">Learners see the options shuffled. Select the correct answer for each question.</p>
        {L.quiz.map((q, i) => (
          <div className="ed-b" key={i}>
            <div className="ed-h">
              <span>Question {i + 1}</span>
              <span>
                <button type="button" className="ib" aria-label={`Delete question ${i + 1}`} onClick={() => set({ quiz: L.quiz.filter((_, k) => k !== i) })}>✕</button>
              </span>
            </div>
            <textarea className="fi" rows={2} placeholder="Question" aria-label="Question" value={q.q} onChange={(e) => setQ(i, { q: e.target.value })} />
            <span className="lbl2">Options: select the correct answer</span>
            {q.options.map((o, j) => (
              <label className="qrow" key={j}>
                <input type="radio" name={`ans${i}`} checked={q.answer === j} aria-label={`Option ${j + 1} is correct`} onChange={() => setQ(i, { answer: j })} />
                <input className="fi" placeholder={`Option ${j + 1}`} aria-label={`Option ${j + 1}`} value={o} onChange={(e) => setQ(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} />
              </label>
            ))}
            <textarea className="fi" rows={2} placeholder="Why the correct answer is right" aria-label="Explanation" value={q.explain} onChange={(e) => setQ(i, { explain: e.target.value })} />
          </div>
        ))}
        <button type="button" className="btn gh" onClick={() => set({ quiz: [...L.quiz, blankQ()] })}>Add question</button>
      </div>

      <div className="savebar">
        <button type="button" className="btn c" onClick={save} disabled={pending}>Save changes</button>
        <Link className="btn gh" href={props.back}>Cancel</Link>
        <span className="mute sm" role="status">{msg || (dirty ? "Unsaved changes" : "")}</span>
      </div>
    </div>
  );
}

function BlockFields({ b, onChange, onBad }: { b: Block; onChange: (b: Block) => void; onBad: (bad: boolean) => void }) {
  const [json, setJson] = useState(() => (b.t === "diagram" ? JSON.stringify(b.d ?? {}, null, 2) : ""));
  const [bad, setBad] = useState(false);
  switch (b.t) {
    case "p":
    case "key":
    case "code":
      return (
        <textarea
          className="fi"
          rows={b.t === "p" ? 5 : b.t === "code" ? 8 : 2}
          placeholder={b.t === "key" ? "The one idea to remember" : b.t === "code" ? "Code" : "Paragraph text"}
          aria-label={TN[b.t]}
          value={b.text ?? ""}
          onChange={(e) => onChange({ ...b, text: e.target.value })}
        />
      );
    case "h":
      return <input className="fi" placeholder="Subheading" aria-label="Subheading" value={b.text ?? ""} onChange={(e) => onChange({ ...b, text: e.target.value })} />;
    case "list":
    case "steps":
      return (
        <>
          <span className="lbl2">One item per line</span>
          <textarea className="fi" rows={4} aria-label="Items" value={(b.items ?? []).join("\n")} onChange={(e) => onChange({ ...b, items: e.target.value.split("\n") })} />
        </>
      );
    case "example":
      return (
        <>
          <input className="fi" placeholder="Example title" aria-label="Example title" value={b.title ?? ""} onChange={(e) => onChange({ ...b, title: e.target.value })} />
          <textarea className="fi" rows={4} placeholder="Example text" aria-label="Example" value={b.text ?? ""} onChange={(e) => onChange({ ...b, text: e.target.value })} />
        </>
      );
    case "diagram": {
      const d: Diagram = b.d ?? {};
      const setD = (nd: Diagram) => {
        setJson(JSON.stringify(nd, null, 2));
        onChange({ ...b, d: nd });
      };
      return (
        <>
          <div className="dprev">
            <DiagramView d={d} />
          </div>
          <input className="fi" placeholder="Diagram title" aria-label="Diagram title" value={d.title ?? ""} onChange={(e) => setD({ ...d, title: e.target.value })} />
          <input className="fi" placeholder="Caption" aria-label="Caption" value={d.caption ?? ""} onChange={(e) => setD({ ...d, caption: e.target.value })} />
          <details>
            <summary>Edit labels and data</summary>
            <textarea
              className={`fi${bad ? " bad" : ""}`}
              rows={12}
              aria-label="Diagram data"
              value={json}
              onChange={(e) => {
                setJson(e.target.value);
                try {
                  const nd = JSON.parse(e.target.value);
                  if (!nd || typeof nd !== "object" || Array.isArray(nd)) throw new Error();
                  setBad(false);
                  onBad(false);
                  onChange({ ...b, d: nd });
                } catch {
                  setBad(true);
                  onBad(true);
                }
              }}
            />
            <p className="hint">Change the words inside the quotes. Kinds: flow, cycle, layers, compare, bars, tokens, tree.</p>
          </details>
        </>
      );
    }
  }
}
