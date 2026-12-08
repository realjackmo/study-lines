import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/brand";
import { SetPasswordForm } from "@/components/auth-forms";
import { firstName, requireMe } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a password · Study Lines" };

async function Greeting() {
  const me = await requireMe(); // the email link signed them in; without a session, back to /login
  return (
    <>
      <h1>Welcome, {firstName(me)}</h1>
      <p className="mute" style={{ margin: "8px 0 20px" }}>
        Choose a password for <b>{me.email}</b>. You’ll use it with your work email to sign in.
      </p>
    </>
  );
}

export default function SetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<h1>Choose a password</h1>}>
        <Greeting />
      </Suspense>
      <SetPasswordForm />
    </AuthShell>
  );
}
