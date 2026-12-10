import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/brand";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Sign in · Briefed" };

export default function LoginPage() {
  return (
    <AuthShell>
      <h1>Sign in</h1>
      <p className="mute" style={{ margin: "8px 0 20px" }}>
        Use your work email to open your courses.
      </p>
      <Suspense fallback={<p className="mute">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
