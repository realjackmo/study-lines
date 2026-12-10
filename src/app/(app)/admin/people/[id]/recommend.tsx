"use client";

import { useActionState } from "react";
import { recommendCourse, type RecommendState } from "../actions";

/** Pick a published course (and an optional note) to recommend to this person. */
export function RecommendForm({ userId, courses }: { userId: string; courses: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<RecommendState, FormData>(recommendCourse, undefined);
  if (!courses.length)
    return <p className="mute sm">Every published course is already recommended or finished. Publish a new course to recommend it.</p>;
  return (
    <form className="rec-form" action={action}>
      <input type="hidden" name="user_id" value={userId} />
      <label className="f">
        Course
        <select className="fi" name="course_id" defaultValue="" required>
          <option value="" disabled>
            Choose a published course
          </option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        <span>
          Why this course <span className="opt-l">Optional</span>
        </span>
        <input className="fi" name="note" maxLength={200} placeholder="For example: before you start running weekly check-ins" />
      </label>
      <button className="btn c" disabled={pending}>
        {pending ? "Saving…" : "Recommend"}
      </button>
      {state?.error && (
        <p className="warn" role="alert">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p className="mute sm" role="status">
          {state.ok}
        </p>
      )}
    </form>
  );
}
