"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ResourceList } from "./resource-list";
import { createCourse, deleteCourse, saveCourse } from "@/app/actions/courses";
import { LEVELS, type CourseDraft } from "@/lib/edit";
import { PAL } from "@/lib/types";

/** New course and Edit course: details, line colour, resources, and the list of stations. */
export function CourseForm({ id, initial }: { id?: string; initial: CourseDraft }) {
  const router = useRouter();
  const [c, setC] = useState<CourseDraft>(initial);
  const [msg, setMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const set = (patch: Partial<CourseDraft>) => {
    setC({ ...c, ...patch });
    setDirty(true);
  };
  const setLesson = (i: number, patch: Partial<CourseDraft["lessons"][number]>) =>
    set({ lessons: c.lessons.map((l, k) => (k === i ? { ...l, ...patch } : l)) });

  const save = () =>
    start(async () => {
      if (!c.title.trim()) return setMsg("The course needs a title.");
      setMsg("Saving…");
      const r = id ? await saveCourse(id, c) : await createCourse(c);
      if ("error" in r) return setMsg(r.error);
      setDirty(false);
      router.push(`/courses/${r.id ?? id}`);
    });

  const remove = () =>
    start(async () => {
      if (!id) return;
      const r = await deleteCourse(id);
      if ("error" in r) return setMsg(r.error);
      router.push("/admin");
    });

  return (
    <div className="form">
      <label className="f">
        Course title
        <input className="fi" maxLength={120} value={c.title} onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label className="f">
        Summary
        <textarea
          className="fi"
          rows={3}
          maxLength={600}
          value={c.summary}
          placeholder="Who it's for and what they'll be able to do"
          onChange={(e) => set({ summary: e.target.value })}
        />
      </label>
      <fieldset className="sg">
        <legend>Level</legend>
        <div className="segs">
          {LEVELS.map((l) => (
            <label key={l}>
              <input type="radio" name="lv" checked={c.level === l} onChange={() => set({ level: l })} />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="sg">
        <legend>Line colour</legend>
        <div className="segs">
          {PAL.map((p, i) => (
            <label key={p.n}>
              <input type="radio" name="col" checked={c.color === i} onChange={() => set({ color: i })} />
              <span>
                <i
                  aria-hidden="true"
                  style={{ display: "inline-block", width: 12, height: 12, borderRadius: 99, background: p.swatch, marginRight: 6 }}
                />
                {p.n}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="box">
        <h3>Before you start: recommended resources</h3>
        <p className="hint">
          Shown to employees on the course page. When Claude writes lessons, it uses the notes, because it can’t open
          links.
        </p>
        <ResourceList value={c.resources} onChange={(resources) => set({ resources })} />
      </div>
      <div>
        <h2 style={{ fontSize: 22 }}>Stations</h2>
        <p className="mute sm">
          Each station is one lesson with a test. Edit titles, goals and lesson resources here; open a lesson to edit its
          text and test.
        </p>
        {c.lessons.map((l, i) => (
          <details className="lr" key={i} open={!id && i === c.lessons.length - 1 && !l.title}>
            <summary>
              Lesson {i + 1}: {l.title || "Untitled"}
            </summary>
            <div>
              <input
                className="fi"
                placeholder="Lesson title"
                aria-label={`Lesson ${i + 1} title`}
                value={l.title}
                onChange={(e) => setLesson(i, { title: e.target.value })}
              />
              <textarea
                className="fi"
                rows={2}
                placeholder="Goal: what the learner can do after this lesson"
                aria-label={`Lesson ${i + 1} goal`}
                value={l.goal}
                onChange={(e) => setLesson(i, { goal: e.target.value })}
              />
              <label className="f" style={{ fontWeight: 600, fontSize: 14 }}>
                Reading time (minutes)
                <input
                  className="fi"
                  type="number"
                  min={3}
                  max={45}
                  style={{ width: 120 }}
                  value={l.minutes}
                  onChange={(e) => setLesson(i, { minutes: Number(e.target.value) || 8 })}
                />
              </label>
              <span className="lbl2">Recommended resources for this lesson</span>
              <ResourceList value={l.resources} onChange={(resources) => setLesson(i, { resources })} />
              {i === c.lessons.length - 1 && c.lessons.length > 1 && (
                <button
                  type="button"
                  className="link"
                  style={{ justifySelf: "start" }}
                  onClick={() => set({ lessons: c.lessons.slice(0, -1) })}
                >
                  Remove this station
                </button>
              )}
            </div>
          </details>
        ))}
        {c.lessons.length < 16 && (
          <button
            type="button"
            className="btn gh"
            style={{ marginTop: 10 }}
            onClick={() => set({ lessons: [...c.lessons, { title: "", goal: "", minutes: 8, resources: [] }] })}
          >
            Add a station
          </button>
        )}
        {id && (
          <p className="mute sm">
            Removing the last station also deletes its text, test and everyone’s results for it.
          </p>
        )}
      </div>
      <div className="savebar">
        <button type="button" className="btn c" onClick={save} disabled={pending}>
          {id ? "Save changes" : "Create course"}
        </button>
        <Link className="btn gh" href={id ? `/courses/${id}` : "/admin"}>
          Cancel
        </Link>
        <span className="mute sm" role="status">
          {msg || (dirty ? "Unsaved changes" : "")}
        </span>
      </div>
      {id && (
        <div className="danger">
          {confirmDelete ? (
            <>
              <p>
                Delete <b>{initial.title}</b> and all its lessons? Employees’ results for it will no longer show. This
                can’t be undone.
              </p>
              <div className="acts">
                <button
                  type="button"
                  className="btn"
                  style={{ background: "var(--no)", color: "#fff" }}
                  onClick={remove}
                  disabled={pending}
                >
                  Delete course
                </button>
                <button type="button" className="link" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="link" onClick={() => setConfirmDelete(true)}>
              Delete this course
            </button>
          )}
        </div>
      )}
    </div>
  );
}
