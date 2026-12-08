"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Fmt } from "./fmt";
import { submitQuiz } from "@/app/actions/quiz";
import type { QuizQuestion, QuizResult } from "@/lib/types";

// Deterministic shuffle (seeded by attempt number and question text) so the server render and the
// browser agree, while each retake gets a fresh order.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
function order(n: number, seed: number) {
  const o = Array.from({ length: n }, (_, i) => i);
  const r = rng(seed);
  for (let j = n - 1; j > 0; j--) {
    const k = Math.floor(r() * (j + 1));
    [o[j], o[k]] = [o[k], o[j]];
  }
  return o;
}

export type QuizNext = { href: string; label: string } | null;

export function Quiz({
  courseId,
  position,
  questions,
  passMark,
  passedMsg,
  failMsg,
  passedBeforeMsg,
  next,
  nextAlways,
}: {
  courseId: string;
  position: number | null;
  questions: QuizQuestion[];
  passMark: number;
  passedMsg: string;
  failMsg: string;
  passedBeforeMsg: string;
  /** Where to go once the station (or exam) is passed. */
  next: QuizNext;
  /** Admins can always move on. */
  nextAlways?: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  // For each question, display slot -> stored option index.
  const orders = useMemo(
    () => questions.map((q) => order(q.options.length, attempt * 7919 + hash(q.q))),
    [questions, attempt],
  );
  const [sel, setSel] = useState<number[]>(() => questions.map(() => -1)); // stored indexes
  const [res, setRes] = useState<QuizResult | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const resRef = useRef<HTMLDivElement>(null);
  const need = Math.ceil(questions.length * passMark);
  const answered = sel.filter((x) => x >= 0).length;

  const check = () =>
    start(async () => {
      setErr("");
      const out = await submitQuiz(courseId, position, sel);
      if ("error" in out) {
        setErr(out.error);
        return;
      }
      setRes(out.result);
      requestAnimationFrame(() => resRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
    });

  const retake = () => {
    setAttempt((a) => a + 1);
    setSel(questions.map(() => -1));
    setRes(null);
    setErr("");
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const msg = !res ? "" : res.passed ? passedMsg : res.passedEver ? passedBeforeMsg : failMsg.replace("{need}", String(need));
  const showNext = res && next && (res.passedEver || nextAlways);

  return (
    <div ref={top}>
      {questions.map((q, k) => {
        const fb = res?.feedback[k];
        return (
          <fieldset className="q" key={k}>
            <legend>
              <span className="qn">{k + 1}</span>
              <span>
                <Fmt text={q.q} />
              </span>
            </legend>
            {orders[k].map((j) => {
              const chosen = sel[k] === j;
              const cls = [
                "opt",
                chosen && "sel",
                fb && j === fb.answer && "ok",
                fb && chosen && j !== fb.answer && "no",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  type="button"
                  key={j}
                  className={cls}
                  aria-pressed={chosen}
                  disabled={!!res || pending}
                  onClick={() => setSel((s) => s.map((x, i) => (i === k ? j : x)))}
                >
                  <Fmt text={q.options[j]} />
                </button>
              );
            })}
            {fb && (
              <p className="ex">
                <b>{fb.correct ? "Correct." : "Not quite."}</b> <Fmt text={fb.explain} />
              </p>
            )}
          </fieldset>
        );
      })}
      {err && (
        <p className="warn" role="alert">
          {err}
        </p>
      )}
      <div className="qa">
        {res ? (
          <>
            <div ref={resRef} className={`res${res.passed ? " pass" : ""}`} role="status">
              <b>
                {res.score}/{res.total}
              </b>
              <span>{msg}</span>
            </div>
            {showNext && (
              <Link className="btn c" href={next.href}>
                {next.label}
              </Link>
            )}
            <button type="button" className="btn gh" onClick={retake}>
              Retake test
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={check} disabled={pending || sel.includes(-1)}>
              {pending ? "Checking…" : "Check answers"}
            </button>
            <span className="mute sm">
              {answered} of {questions.length} answered
            </span>
          </>
        )}
      </div>
    </div>
  );
}
