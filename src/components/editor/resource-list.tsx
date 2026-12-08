"use client";

import { useState } from "react";
import { ResLink } from "@/components/lesson-body";
import { host } from "@/lib/content";
import type { Resource } from "@/lib/types";

/** Edit a list of recommended resources (title, link, team notes). Ported from the prototype's resBox(). */
export function ResourceList({ value, onChange }: { value: Resource[]; onChange: (v: Resource[]) => void }) {
  const [draft, setDraft] = useState<Resource>({ title: "", url: "", note: "" });
  const [err, setErr] = useState("");
  const add = () => {
    const r = { title: draft.title.trim(), url: draft.url.trim(), note: draft.note.trim() };
    if (!r.title && !r.url) return setErr("Add a title or a link.");
    if (r.url && !/^https:\/\//i.test(r.url)) return setErr("Links need to start with https://");
    onChange([...value, r]);
    setDraft({ title: "", url: "", note: "" });
    setErr("");
  };
  return (
    <div>
      {value.length ? (
        <ul className="rl">
          {value.map((r, k) => (
            <li key={k}>
              <div>
                <ResLink r={r} />
                {r.url && <small>{host(r.url)}</small>}
                {r.note && <small>{r.note}</small>}
              </div>
              <button type="button" className="link" onClick={() => onChange(value.filter((_, i) => i !== k))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mute sm" style={{ margin: "4px 0 0" }}>
          None yet.
        </p>
      )}
      <div className="radd">
        <input
          className="fi"
          placeholder="Title, e.g. Our 1:1 playbook"
          aria-label="Resource title"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <input
          className="fi"
          placeholder="https://… (optional)"
          aria-label="Resource link"
          value={draft.url}
          onChange={(e) => setDraft({ ...draft, url: e.target.value })}
        />
        <textarea
          className="fi"
          rows={2}
          placeholder="Notes: key points Claude should use (optional)"
          aria-label="Resource notes"
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
        />
        <button type="button" className="btn gh" onClick={add}>
          Add resource
        </button>
        {err && <p className="warn">{err}</p>}
      </div>
    </div>
  );
}
