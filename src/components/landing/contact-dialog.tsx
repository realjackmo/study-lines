"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { sendContactRequest, type ContactState } from "@/app/actions/contact";
import { TEAM_SIZES, workEmailProblem } from "@/lib/email";

const show = (s: string) => s.replace("-", "–");

function Close({ onClick }: { onClick: () => void }) {
  return (
    <button className="lp-x" type="button" aria-label="Close" onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0E1F19" strokeWidth="2.4" strokeLinecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <span className="lp-ferr" id={id} role="alert">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B23A0E" strokeWidth="2.4" strokeLinecap="round" style={{ flex: "none", marginTop: 2 }} aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5v.1" />
      </svg>
      {msg}
    </span>
  );
}

/**
 * The contact pop-up. Opens from any link marked data-contact on the landing page (those links fall
 * back to a plain email link before the page's scripts load).
 */
export function ContactDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  // After a request is sent, closing the pop-up resets it, so it opens with an empty form next time.
  const [round, setRound] = useState(0);
  const sent = useRef(false);
  useEffect(() => {
    const open = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("[data-contact]");
      if (!a) return;
      e.preventDefault();
      ref.current?.showModal();
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, []);
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref}
      className="lp-cf"
      aria-labelledby="cf-title"
      onClick={(e) => {
        // A click on the dimmed backdrop (outside the box) closes it.
        const r = e.currentTarget.getBoundingClientRect();
        if (e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
      }}
      onClose={() => {
        if (sent.current) {
          sent.current = false;
          setRound((r) => r + 1);
        }
      }}
    >
      <ContactForm key={round} close={close} onSent={() => (sent.current = true)} />
    </dialog>
  );
}

function ContactForm({ close, onSent }: { close: () => void; onSent: () => void }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactRequest, undefined);
  const [size, setSize] = useState("");
  const [emailMsg, setEmailMsg] = useState<string>();
  const [missing, setMissing] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (state?.ok) onSent();
  }, [state, onSent]);

  if (state?.ok) {
    return (
      <div className="lp-box">
        <Close onClick={close} />
        <div className="lp-done" role="status">
          <div className="lp-okmark">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0E3B2E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h2 id="cf-title">Thank you, {state.firstName}</h2>
          <p>
            We’ve got your request for {state.company}. We’ll write to you at <b>{state.email}</b> soon.
          </p>
          <button className="lp-btn lp-pri" type="button" onClick={close}>
            Back to the page
          </button>
        </div>
      </div>
    );
  }

  const serverField = state && !state.ok ? state.field : undefined;
  const err = (f: string) => (serverField === f ? state?.error : undefined);
  const emailError = emailMsg ?? err("email");
  const need = (f: string, msg: string) => (missing[f] ? msg : err(f));

  const check = (e: React.FormEvent<HTMLFormElement>) => {
    const fd = new FormData(e.currentTarget);
    const gaps: Record<string, boolean> = {};
    for (const f of ["firstName", "lastName", "company"]) if (!String(fd.get(f) ?? "").trim()) gaps[f] = true;
    if (!size) gaps.teamSize = true;
    const bad = workEmailProblem(String(fd.get("email") ?? ""));
    setEmailMsg(bad);
    setMissing(gaps);
    if (bad || Object.keys(gaps).length) {
      e.preventDefault();
      const first = gaps.firstName ? "cf-first" : gaps.lastName ? "cf-last" : bad ? "cf-email" : gaps.company ? "cf-company" : "cf-size-0";
      document.getElementById(first)?.focus();
    }
  };

  return (
    <div className="lp-box">
      <Close onClick={close} />
      <h2 id="cf-title">Bring Briefed to your team</h2>
      <p className="lp-intro">Tell us a little about your company, and we’ll get in touch to set up your first course.</p>
      <form action={action} onSubmit={check} noValidate>
        <div className="lp-two">
          <label>
            First name
            <input id="cf-first" name="firstName" autoComplete="given-name" placeholder="Maya" maxLength={80}
              className={need("firstName", "x") ? "lp-bad" : undefined} aria-invalid={!!need("firstName", "x")}
              onChange={() => setMissing((m) => ({ ...m, firstName: false }))} />
            <FieldError id="cf-first-err" msg={need("firstName", "Enter your first name.")} />
          </label>
          <label>
            Last name
            <input id="cf-last" name="lastName" autoComplete="family-name" placeholder="Ross" maxLength={80}
              className={need("lastName", "x") ? "lp-bad" : undefined} aria-invalid={!!need("lastName", "x")}
              onChange={() => setMissing((m) => ({ ...m, lastName: false }))} />
            <FieldError id="cf-last-err" msg={need("lastName", "Enter your last name.")} />
          </label>
        </div>
        <label>
          Work email
          <input id="cf-email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="name@company.com" maxLength={200}
            className={emailError ? "lp-bad" : undefined} aria-invalid={!!emailError} aria-describedby={emailError ? "cf-email-err" : undefined}
            onBlur={(e) => e.currentTarget.value.trim() && setEmailMsg(workEmailProblem(e.currentTarget.value))}
            onChange={(e) => emailMsg && setEmailMsg(workEmailProblem(e.currentTarget.value))} />
          <FieldError id="cf-email-err" msg={emailError} />
        </label>
        <label>
          Company name
          <input id="cf-company" name="company" autoComplete="organization" placeholder="Northwind" maxLength={120}
            className={need("company", "x") ? "lp-bad" : undefined} aria-invalid={!!need("company", "x")}
            onChange={() => setMissing((m) => ({ ...m, company: false }))} />
          <FieldError id="cf-company-err" msg={need("company", "Enter your company’s name.")} />
        </label>
        <fieldset>
          <legend>How many people work there?</legend>
          <div className="lp-seg" role="radiogroup" aria-label="How many people work there?">
            {TEAM_SIZES.map((s, i) => (
              <button key={s} id={`cf-size-${i}`} type="button" role="radio" aria-checked={size === s}
                className={size === s ? "lp-on" : undefined}
                onClick={() => { setSize(s); setMissing((m) => ({ ...m, teamSize: false })); }}>
                {show(s)}
              </button>
            ))}
          </div>
          <input type="hidden" name="teamSize" value={size} />
          <FieldError id="cf-size-err" msg={need("teamSize", "Choose how many people work there.")} />
        </fieldset>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
        {state && !state.ok && !state.field && state.error && <p className="lp-warn" role="alert">{state.error}</p>}
        <button className="lp-btn lp-pri lp-send" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send"}
        </button>
        <p className="lp-fine">
          We only use this to reply to you. See our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </form>
    </div>
  );
}
