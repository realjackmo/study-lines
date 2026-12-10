"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { copyBuiltIns, makeLive, savePromptVersion, tryLessonVersion } from "@/app/actions/dev";

export type VersionRow = { version: number; live: boolean; message: string; createdAt: string; avg: number | null };

const day = (t: string) =>
  t ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "";

export function PromptEditor(p: {
  promptKey: string;
  title: string;
  about: string;
  name: string;
  connected: boolean;
  inLangfuse: boolean;
  selected: number | null;
  live: number | null;
  text: string;
  expected: string[];
  versions: VersionRow[];
  tryLessons: { courseId: string; position: number; label: string }[];
}) {
  const router = useRouter();
  const [text, setText] = useState(p.text);
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [pending, start] = useTransition();
  const dirty = text !== p.text;
  const missing = p.expected.filter((v) => !new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`).test(text));
  const canSave = p.connected && p.inLangfuse;

  const go = (v: number | null) => router.push(`/admin/dev/prompts?p=${p.promptKey}${v ? `&v=${v}` : ""}`);

  const save = () =>
    start(async () => {
      setMsg({});
      const r = await savePromptVersion(p.promptKey, text, message);
      if ("error" in r) return setMsg({ error: r.error });
      setMsg({ ok: `Saved as version ${r.version}. It isn’t live until you make it live.` });
      go(r.version);
    });
  const live = () =>
    start(async () => {
      if (!p.selected) return;
      setMsg({});
      const r = await makeLive(p.promptKey, p.selected);
      if ("error" in r) return setMsg({ error: r.error });
      setMsg({ ok: `Version ${p.selected} is live. Claude uses it from the next request.` });
      router.refresh();
    });

  return (
    <section className="dev-card dev-editor">
      <div className="dev-editor-h">
        <div>
          <h2>{p.title}</h2>
          <p className="mute sm">
            {p.about} <code>{p.name}</code>
          </p>
        </div>
        {p.versions.length > 0 && (
          <label className="f sm">
            Version
            <select className="fi" value={p.selected ?? ""} onChange={(e) => go(Number(e.target.value))}>
              {p.versions.map((v) => (
                <option key={v.version} value={v.version}>
                  v{v.version}
                  {v.live ? " · live" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!p.inLangfuse && (
        <p className="dev-note sm">
          {p.connected
            ? "This prompt isn’t in Langfuse yet, so this is the built-in copy. Copy the built-in prompts to Langfuse to edit and version it."
            : "Langfuse isn’t connected, so this is the built-in copy, shown read-only."}
        </p>
      )}

      <div className="vars">
        <span className="mute sm">Variables:</span>
        {p.expected.map((v) => (
          <code key={v} className={missing.includes(v) ? "miss" : ""}>{`{{${v}}}`}</code>
        ))}
      </div>
      {missing.length > 0 && (
        <p className="warn sm" role="alert">
          Not used in this text: {missing.map((v) => `{{${v}}}`).join(", ")}. Claude won’t see that information.
        </p>
      )}

      <label className="f">
        Prompt text
        <textarea
          className="fi mono"
          rows={18}
          value={text}
          onChange={(e) => setText(e.target.value)}
          readOnly={!canSave}
          spellCheck={false}
        />
      </label>

      {canSave && (
        <>
          <label className="f">
            What changed in this version
            <input
              className="fi"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="For example: shorter paragraphs, one worked example per lesson"
              maxLength={200}
            />
          </label>
          <div className="row-btns">
            <button type="button" className="btn c" disabled={pending || !dirty} onClick={save}>
              {pending ? "Working…" : "Save as new version"}
            </button>
            {p.selected && p.selected !== p.live && !dirty && (
              <button type="button" className="btn gh" disabled={pending} onClick={live}>
                Make v{p.selected} live
              </button>
            )}
          </div>
        </>
      )}
      {msg.error && (
        <p className="warn" role="alert">
          {msg.error}
        </p>
      )}
      {msg.ok && (
        <p className="ok-msg" role="status">
          {msg.ok}
        </p>
      )}

      {p.promptKey === "lesson" && canSave && p.selected && p.tryLessons.length > 0 && (
        <TryLesson version={p.selected} lessons={p.tryLessons} />
      )}

      {p.versions.length > 0 && (
        <div className="vtable">
          <div className="dev-eyebrow">Versions</div>
          <table>
            <thead>
              <tr>
                <th>Version</th>
                <th>Status</th>
                <th>What changed</th>
                {p.promptKey === "lesson" && <th>Average grade</th>}
                <th>Saved</th>
              </tr>
            </thead>
            <tbody>
              {p.versions.map((v) => (
                <tr key={v.version} className={v.version === p.selected ? "sel" : ""}>
                  <td>
                    <button type="button" className="link" onClick={() => go(v.version)}>
                      v{v.version}
                    </button>
                  </td>
                  <td>{v.live ? <span className="live-pill">Live</span> : <span className="mute">Not live</span>}</td>
                  <td>{v.message || <span className="mute">—</span>}</td>
                  {p.promptKey === "lesson" && <td>{v.avg ? `${v.avg.toFixed(1)} / 5` : <span className="mute">Not graded</span>}</td>}
                  <td className="mute">{day(v.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TryLesson({ version, lessons }: { version: number; lessons: { courseId: string; position: number; label: string }[] }) {
  const [pick, setPick] = useState(0);
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Awaited<ReturnType<typeof tryLessonVersion>> | null>(null);
  const run = () =>
    start(async () => {
      setRes(null);
      const l = lessons[pick];
      setRes(await tryLessonVersion(version, l.courseId, l.position));
    });
  return (
    <div className="try">
      <div className="dev-eyebrow">Try v{version} on a lesson</div>
      <p className="mute sm">
        Claude writes the lesson with this version and the Lesson grader scores it. Nothing is saved to the course. It
        uses about the same tokens as writing one lesson.
      </p>
      <div className="row-btns">
        <select className="fi" value={pick} onChange={(e) => setPick(Number(e.target.value))} aria-label="Lesson to try">
          {lessons.map((l, i) => (
            <option key={`${l.courseId}-${l.position}`} value={i}>
              {l.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn gh" disabled={pending} onClick={run}>
          {pending ? "Writing and grading…" : "Try on this lesson"}
        </button>
      </div>
      {res && "error" in res && (
        <p className="warn" role="alert">
          {res.error}
        </p>
      )}
      {res && "grade" in res && (
        <div className="try-out" role="status">
          <span>
            Accuracy <b>{res.grade.accuracy}</b>
          </span>
          <span>
            Clarity <b>{res.grade.clarity}</b>
          </span>
          <span>
            Test quality <b>{res.grade.test_quality}</b>
          </span>
          <span className="mute">
            {res.words} words · {res.sections} sections · {res.questions} questions
          </span>
          {res.grade.reason && <p>“{res.grade.reason}”</p>}
        </div>
      )}
    </div>
  );
}

export function CopyBuiltIns() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        className="btn c"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await copyBuiltIns();
            if ("error" in r) setError(r.error);
            else router.refresh();
          })
        }
      >
        {pending ? "Copying…" : "Copy built-in prompts to Langfuse"}
      </button>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
