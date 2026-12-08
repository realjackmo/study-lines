"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { suggestFurther, writeExam, writeLesson } from "@/app/actions/ai";

const OFF = "Claude writing switches on once an Anthropic API key is added in Vercel (ANTHROPIC_API_KEY).";

/** One Claude action: write or rewrite a lesson, suggest resources, or write the exam. */
export function ClaudeButton({
  kind,
  id,
  position = 0,
  label,
  busy,
  enabled,
  primary,
}: {
  kind: "lesson" | "further" | "exam";
  id: string;
  position?: number;
  label: string;
  busy: string;
  enabled: boolean;
  primary?: boolean;
}) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setErr("");
      const r =
        kind === "lesson" ? await writeLesson(id, position) : kind === "further" ? await suggestFurther(id, position) : await writeExam(id);
      if ("error" in r) setErr(r.error);
      else router.refresh();
    });
  return (
    <>
      <button type="button" className={primary ? "btn c" : "btn gh"} onClick={run} disabled={!enabled || pending} title={enabled ? undefined : OFF}>
        {pending ? busy : label}
      </button>
      {pending && (
        <span className="think" style={{ margin: 0 }}>
          <span className="spin" />
          <span>Usually 30–90 seconds. Keep this page open.</span>
        </span>
      )}
      {err && <span className="warn">{err}</span>}
      {!enabled && <span className="mute sm">{OFF}</span>}
    </>
  );
}

/** Writes every unwritten lesson of a course, one after another. */
export function WriteAll({ id, positions, enabled }: { id: string; positions: number[]; enabled: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [running, setRunning] = useState(false);
  const stop = useRef(false);
  if (!positions.length) return null;
  const run = async () => {
    setRunning(true);
    stop.current = false;
    for (const [k, p] of positions.entries()) {
      if (stop.current) break;
      setMsg(`Writing lesson ${p + 1} (${k + 1} of ${positions.length})…`);
      const r = await writeLesson(id, p);
      if ("error" in r) {
        setMsg(`Stopped at lesson ${p + 1}: ${r.error}`);
        setRunning(false);
        router.refresh();
        return;
      }
      router.refresh();
    }
    setMsg(stop.current ? "Stopped." : "All lessons written. Review them before publishing.");
    setRunning(false);
  };
  return (
    <>
      {running ? (
        <button type="button" className="btn gh" onClick={() => (stop.current = true)}>
          Stop after this lesson
        </button>
      ) : (
        <button type="button" className="btn gh" onClick={run} disabled={!enabled} title={enabled ? undefined : OFF}>
          Write {positions.length} remaining lesson{positions.length > 1 ? "s" : ""} with Claude
        </button>
      )}
      {msg && (
        <span className={running ? "think" : "mute sm"} style={{ margin: 0 }}>
          {running && <span className="spin" />}
          <span>{msg}</span>
        </span>
      )}
    </>
  );
}
