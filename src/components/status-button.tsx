"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setCourseStatus } from "@/app/actions/courses";

/** Publish or unpublish a course from its page. */
export function StatusButton({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className={published ? "btn gh" : "btn c"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setCourseStatus(id, !published);
            if ("error" in r) setMsg(r.error);
            else router.refresh();
          })
        }
      >
        {pending ? "Saving…" : published ? "Unpublish" : "Publish to employees"}
      </button>
      {msg && <span className="warn sm">{msg}</span>}
    </>
  );
}
