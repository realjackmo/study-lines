"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importCourses } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState(importCourses, undefined);
  return (
    <form className="box form" action={action}>
      <label className="f">
        Export file
        <input className="fi" type="file" name="file" accept="application/json,.json" required />
      </label>
      {state?.error && (
        <p className="warn" role="alert">
          {state.error}
        </p>
      )}
      {state?.summary && (
        <div className="done-msg" role="status">
          <p style={{ margin: 0 }}>
            Imported {state.summary.courses} courses, {state.summary.stations} stations ({state.summary.written}{" "}
            written), {state.summary.tests} station tests and {state.summary.exams} final exams.
          </p>
          <ul style={{ margin: "8px 0 0" }}>
            {state.summary.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p style={{ margin: "8px 0 0" }}>
            <Link href="/courses">See the courses</Link>
          </p>
        </div>
      )}
      <div>
        <button className="btn c" disabled={pending}>
          {pending ? "Importing…" : "Import"}
        </button>
      </div>
    </form>
  );
}
