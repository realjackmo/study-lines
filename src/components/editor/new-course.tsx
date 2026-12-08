"use client";

import { useState, useTransition } from "react";
import { CourseForm } from "./course-form";
import { ResourceList } from "./resource-list";
import { planOutline } from "@/app/actions/ai";
import { LEVELS, type CourseDraft } from "@/lib/edit";
import type { Resource } from "@/lib/types";

const BLANK: CourseDraft = {
  title: "",
  summary: "",
  topic: "",
  level: "Beginner",
  color: 0,
  resources: [],
  lessons: [{ title: "", goal: "", minutes: 8, resources: [] }],
};

/** New course: optionally let Claude plan the stations, then review and create. */
export function NewCourse({ ai }: { ai: boolean }) {
  const [draft, setDraft] = useState<CourseDraft>(BLANK);
  const [version, setVersion] = useState(0);
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("Beginner");
  const [len, setLen] = useState(6);
  const [focus, setFocus] = useState("");
  const [resources, setResources] = useState<Resource[]>([]);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const plan = () =>
    start(async () => {
      setMsg("");
      const r = await planOutline({ topic, level, len, focus, resources });
      if ("error" in r) return setMsg(r.error);
      setDraft(r.draft);
      setVersion((v) => v + 1);
      setMsg("Claude planned the stations below. Review and adjust them, then create the course.");
    });

  return (
    <>
      <div className="box" style={{ marginTop: 24 }}>
        <h3>Plan with Claude</h3>
        <p className="hint">
          Describe the topic and Claude drafts the route of lessons. You can change everything before creating the
          course.
          {!ai && " Claude planning switches on once an Anthropic API key is added in Vercel; until then, fill in the form below yourself."}
        </p>
        <div className="form" style={{ marginTop: 12, gap: 14 }}>
          <label className="f">
            Topic
            <input className="fi" maxLength={160} placeholder="e.g. Running great 1:1 meetings" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </label>
          <fieldset className="sg">
            <legend>Level</legend>
            <div className="segs">
              {LEVELS.map((l) => (
                <label key={l}>
                  <input type="radio" name="plv" checked={level === l} onChange={() => setLevel(l)} />
                  <span>{l}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="sg">
            <legend>Length</legend>
            <div className="segs">
              {[4, 6, 8].map((n) => (
                <label key={n}>
                  <input type="radio" name="pln" checked={len === n} onChange={() => setLen(n)} />
                  <span>{n} lessons</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="f">
            What should people be able to do at the end? <span className="opt-l">Optional</span>
            <textarea className="fi" rows={2} maxLength={400} value={focus} onChange={(e) => setFocus(e.target.value)} />
          </label>
          <div>
            <span className="lbl2">Resources your team trusts (optional)</span>
            <ResourceList value={resources} onChange={setResources} />
          </div>
          <div className="acts">
            <button type="button" className="btn c" onClick={plan} disabled={!ai || pending || !topic.trim()}>
              {pending ? "Claude is planning…" : "Plan the course"}
            </button>
            {pending && (
              <span className="think" style={{ margin: 0 }}>
                <span className="spin" />
                <span>Usually 10–30 seconds.</span>
              </span>
            )}
            {msg && <span className={msg.startsWith("Claude planned") ? "mute sm" : "warn"}>{msg}</span>}
          </div>
        </div>
      </div>
      <CourseForm key={version} initial={draft} />
    </>
  );
}
