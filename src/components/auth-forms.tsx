"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { changePassword, requestReset, setPassword, signIn, type FormState } from "@/app/actions/auth";
import { emailProblem, isEmailError } from "@/lib/email";

function PasswordInput({ name, autoComplete, placeholder }: { name: string; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className="pw">
      <input
        className="fi"
        type={show ? "text" : "password"}
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
      />
      <button type="button" className="link" aria-pressed={show} onClick={() => setShow(!show)}>
        {show ? "Hide" : "Show"}
      </button>
    </span>
  );
}

/**
 * Work email field that checks the address in the browser: after the person leaves the field, and
 * again on submit, where `guardEmail` stops the form until the address looks right.
 */
function EmailField({ defaultValue, error }: { defaultValue?: string; error?: string }) {
  const [problem, setProblem] = useState<string | undefined>();
  const shown = problem ?? error;
  return (
    <label className="f">
      Work email
      <input
        className="fi"
        type="email"
        name="email"
        inputMode="email"
        autoComplete="username"
        placeholder="name@company.com"
        defaultValue={defaultValue}
        aria-invalid={shown ? true : undefined}
        aria-describedby={shown ? "email-err" : undefined}
        onBlur={(e) => setProblem(e.currentTarget.value.trim() ? emailProblem(e.currentTarget.value) : undefined)}
        onInput={(e) => problem && !emailProblem(e.currentTarget.value) && setProblem(undefined)}
        ref={(el) => {
          if (el) (el as CheckedInput).showProblem = () => setProblem(emailProblem(el.value));
        }}
        data-email-check=""
      />
      {shown && (
        <span id="email-err" className="ferr" role="alert">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8 4.5v4.2M8 11.2v.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          {shown}
        </span>
      )}
    </label>
  );
}

type CheckedInput = HTMLInputElement & { showProblem?: () => void };

/** onSubmit guard: blocks sending while the email field holds something that isn't an address. */
function guardEmail(e: React.FormEvent<HTMLFormElement>) {
  const input = e.currentTarget.querySelector<CheckedInput>("input[data-email-check]");
  if (input && emailProblem(input.value)) {
    e.preventDefault();
    input.showProblem?.();
    input.focus();
  }
}

const Msg = ({ state }: { state: FormState }) =>
  state?.error ? (
    <p className="warn" role="alert">
      {state.error}
    </p>
  ) : state?.ok ? (
    <p className="done-msg" role="status">
      {state.ok}
    </p>
  ) : null;

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(signIn, undefined);
  const linkError = params.get("error") === "link";
  useEffect(() => {
    // Links in Supabase's default emails can land here with the session in the URL fragment.
    if (/access_token=|error_description=/.test(window.location.hash))
      window.location.replace(`/auth/callback${window.location.hash}`);
  }, []);
  return (
    <form className="form" action={action} onSubmit={guardEmail} noValidate>
      <input type="hidden" name="next" value={params.get("next") ?? "/home"} />
      {params.get("reason") && !state && (
        <p className="warn" role="alert">
          You’re signed in, but your account couldn’t be opened. Details: {params.get("reason")}
        </p>
      )}
      {linkError && !state && (
        <p className="warn" role="alert">
          That link has expired or was already used. Sign in, or reset your password to get a new one.
        </p>
      )}
      <EmailField defaultValue={state?.email} key={state?.email ?? ""} error={isEmailError(state?.error) ? state?.error : undefined} />
      <label className="f">
        Password
        <PasswordInput name="password" autoComplete="current-password" />
      </label>
      <Msg state={isEmailError(state?.error) ? undefined : state} />
      <button className="btn c" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <div className="lg-links">
        <Link className="link" href="/forgot-password">
          Forgot password?
        </Link>
      </div>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(requestReset, undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const sent = state?.ok === "sent";
  useEffect(() => {
    // Opens only when Supabase accepted the email; every new send gives a new state object.
    if (sent && !dialog.current?.open) dialog.current?.showModal();
  }, [state, sent]);
  return (
    <>
      <form id="reset-form" className="form" action={action} onSubmit={guardEmail} noValidate>
        <EmailField
          defaultValue={state?.email}
          key={`${state?.email ?? ""}${state?.error ?? ""}`}
          error={isEmailError(state?.error) ? state?.error : undefined}
        />
        {state?.error && !isEmailError(state.error) && <Msg state={state} />}
        <button className="btn c" style={{ width: "100%" }} disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </button>
        <div className="lg-links">
          <Link className="link" href="/login">
            Back to sign in
          </Link>
        </div>
      </form>
      <dialog ref={dialog} className="pop" aria-labelledby="sent-title">
        <button type="button" className="pop-x" aria-label="Close" onClick={() => dialog.current?.close()}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <span className="pop-ic" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 28 28">
            <rect x="4" y="7" width="20" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M5 9l9 6 9-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </span>
        <h2 id="sent-title">Check your email</h2>
        <p>
          If there’s an account for <b>{state?.email}</b>, a reset link is on its way. It works for one hour, on any
          device.
        </p>
        <p className="mute sm">Nothing after a few minutes? Check your spam folder, or send it again.</p>
        <div className="pop-act">
          <Link className="btn c" href="/login">
            Back to sign in
          </Link>
          <button
            type="submit"
            form="reset-form"
            className="btn gh"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            {pending ? "Sending…" : "Send again"}
          </button>
        </div>
      </dialog>
    </>
  );
}

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, undefined);
  return (
    <form className="form" action={action}>
      <label className="f">
        New password
        <PasswordInput name="password" autoComplete="new-password" placeholder="At least 10 characters" />
      </label>
      <label className="f">
        Type it again
        <PasswordInput name="again" autoComplete="new-password" />
      </label>
      <Msg state={state} />
      <button className="btn c" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Saving…" : "Save password and continue"}
      </button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form className="form acct-form" action={action}>
      <label className="f">
        Current password
        <PasswordInput name="current" autoComplete="current-password" />
      </label>
      <label className="f">
        New password
        <PasswordInput name="password" autoComplete="new-password" />
        <span className="hint">At least 10 characters. A short sentence is easy to remember.</span>
      </label>
      <label className="f">
        Repeat new password
        <PasswordInput name="again" autoComplete="new-password" />
      </label>
      {state?.ok ? (
        <p className="ok-msg" role="status">
          {state.ok}
        </p>
      ) : (
        <Msg state={state} />
      )}
      <button className="btn c" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
      <Link className="link" href="/forgot-password" style={{ justifySelf: "start" }}>
        Forgot your current password? Reset it by email
      </Link>
    </form>
  );
}
