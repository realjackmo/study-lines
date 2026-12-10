"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { gradeMissing, setAutoGradeAction } from "@/app/actions/dev";

export function AutoGradeToggle({ on }: { on: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(on);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <label className="toggle">
        Grade new lessons automatically
        <input
          type="checkbox"
          checked={checked}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setChecked(next);
            start(async () => {
              const r = await setAutoGradeAction(next);
              if ("error" in r) {
                setChecked(!next);
                setError(r.error);
              } else router.refresh();
            });
          }}
        />
      </label>
      {error && (
        <p className="warn sm" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export function GradeMissing({ count }: { count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  if (!count && !msg.ok) return null;
  return (
    <div className="grade-missing">
      <button
        type="button"
        className="btn c"
        disabled={pending || !count}
        onClick={() =>
          start(async () => {
            setMsg({});
            const r = await gradeMissing();
            if ("error" in r) return setMsg({ error: r.error });
            setMsg({ ok: r.left ? `Graded ${r.graded}. ${r.left} still to grade: click again.` : `Graded ${r.graded}. All written lessons have a grade.` });
            router.refresh();
          })
        }
      >
        {pending ? "Grading…" : `Grade ${count} lesson${count === 1 ? "" : "s"} without a score`}
      </button>
      {msg.error && (
        <p className="warn sm" role="alert">
          {msg.error}
        </p>
      )}
      {msg.ok && (
        <p className="mute sm" role="status">
          {msg.ok}
        </p>
      )}
    </div>
  );
}
