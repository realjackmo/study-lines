"use client";

import { useActionState } from "react";
import { updatePerson } from "../actions";

export function DetailsForm(p: { id: string; first_name: string; last_name: string; department: string; position: string }) {
  const [state, action, pending] = useActionState(updatePerson, undefined);
  return (
    <details className="lr" style={{ marginTop: 16 }}>
      <summary>Edit details</summary>
      <form className="form" action={action} style={{ marginTop: 0, paddingBottom: 14 }}>
        <input type="hidden" name="id" value={p.id} />
        <div className="radd" style={{ margin: 0 }}>
          <label className="f">
            First name
            <input className="fi" name="first_name" defaultValue={p.first_name} required />
          </label>
          <label className="f">
            Last name
            <input className="fi" name="last_name" defaultValue={p.last_name} />
          </label>
          <label className="f">
            Department
            <input className="fi" name="department" defaultValue={p.department} />
          </label>
          <label className="f">
            Position
            <input className="fi" name="position" defaultValue={p.position} />
          </label>
        </div>
        <div className="acts">
          <button className="btn c" disabled={pending}>
            {pending ? "Saving…" : "Save details"}
          </button>
          {state?.error && <span className="warn">{state.error}</span>}
          {state?.ok && <span className="mute sm">{state.ok}</span>}
        </div>
      </form>
    </details>
  );
}
