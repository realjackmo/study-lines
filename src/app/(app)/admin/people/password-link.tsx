"use client";

import { useState, useTransition } from "react";
import { passwordLink } from "./actions";

/** Makes a one-time "choose a new password" link for one person and copies it. */
export function PasswordLink({ id, name }: { id: string; name: string }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <span style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button
        type="button"
        className="link"
        disabled={pending}
        aria-label={`Make a password link for ${name}`}
        onClick={() =>
          start(async () => {
            const r = await passwordLink(id);
            if (!r.link) return setMsg(r.error ?? "Something went wrong.");
            try {
              await navigator.clipboard.writeText(r.link);
              setMsg("Link copied. It works once, for 24 hours.");
            } catch {
              window.prompt("Copy this one-time link:", r.link);
            }
          })
        }
      >
        {pending ? "Making link…" : "Password link"}
      </button>
      {msg && (
        <span className="mute sm" role="status">
          {msg}
        </span>
      )}
    </span>
  );
}
