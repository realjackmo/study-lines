"use client";

import { useActionState, useState } from "react";
import { invitePerson } from "./actions";

export function InviteForm() {
  const [state, action, pending] = useActionState(invitePerson, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <form className="box form" action={action} style={{ marginBottom: 24 }}>
      <h2 style={{ fontSize: 22 }}>Invite a person</h2>
      <p className="mute sm" style={{ margin: 0 }}>
        They get an account as an employee and choose their own password from the link.
      </p>
      <div className="radd" style={{ margin: 0 }}>
        <label className="f">
          First name
          <input className="fi" name="first_name" autoComplete="off" required />
        </label>
        <label className="f">
          Last name
          <input className="fi" name="last_name" autoComplete="off" />
        </label>
      </div>
      <label className="f">
        Work email
        <input className="fi" type="email" name="email" autoComplete="off" placeholder="name@company.com" required />
      </label>
      <div className="radd" style={{ margin: 0 }}>
        <label className="f">
          Department
          <input className="fi" name="department" autoComplete="off" placeholder="Operations" />
        </label>
        <label className="f">
          Position
          <input className="fi" name="position" autoComplete="off" placeholder="Community manager" />
        </label>
      </div>
      <fieldset className="segs" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="lbl2">How should they get the link?</legend>
        <label>
          <input type="radio" name="mode" value="link" defaultChecked />
          <span>Give me a link to send</span>
        </label>
        <label>
          <input type="radio" name="mode" value="email" />
          <span>Email it (needs custom SMTP)</span>
        </label>
      </fieldset>
      {state?.error && (
        <p className="warn" role="alert">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <div className="done-msg" role="status">
          <p style={{ margin: 0 }}>{state.ok}</p>
          {state.link && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <input className="fi" readOnly value={state.link} aria-label="Invitation link" style={{ flex: "1 1 260px" }} />
              <button
                type="button"
                className="btn gh"
                onClick={() => navigator.clipboard?.writeText(state.link!).then(() => setCopied(true))}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          )}
        </div>
      )}
      <div>
        <button className="btn c" disabled={pending}>
          {pending ? "Creating…" : "Invite"}
        </button>
      </div>
    </form>
  );
}
