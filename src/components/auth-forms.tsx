"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { requestReset, setPassword, signIn, type FormState } from "@/app/actions/auth";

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
    <form className="form" action={action}>
      <input type="hidden" name="next" value={params.get("next") ?? "/"} />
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
      <label className="f">
        Work email
        <input
          className="fi"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="username"
          placeholder="name@company.com"
          defaultValue={state?.email}
          key={state?.email ?? ""}
          required
        />
      </label>
      <label className="f">
        Password
        <PasswordInput name="password" autoComplete="current-password" />
      </label>
      <Msg state={state} />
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
  return (
    <form className="form" action={action}>
      <label className="f">
        Work email
        <input className="fi" type="email" name="email" autoComplete="username" placeholder="name@company.com" required />
      </label>
      <Msg state={state} />
      <button className="btn c" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
      <div className="lg-links">
        <Link className="link" href="/login">
          Back to sign in
        </Link>
      </div>
    </form>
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
