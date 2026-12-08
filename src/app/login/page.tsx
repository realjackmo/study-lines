import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/brand";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Sign in · Study Lines" };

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
      <details className="about">
        <summary>How does this sign-in work?</summary>
        <p>
          <b>Your account:</b> an admin invites you from the People list. The invitation email has a link where you
          choose your password. After that, sign in here with your work email and that password.
        </p>
        <p>
          <b>Your role:</b> admins create, edit and publish courses and see the team’s results. Employees take
          published courses; their test results are saved and visible to admins.
        </p>
        <p>
          <b>Security:</b> passwords are checked by Supabase Auth and stored only as a secure hash. Test answers are
          graded on the server, so they never reach your browser before you submit.
        </p>
        <p>
          <b>Forgot your password?</b> Use the link above to get a reset email. No account yet? Ask your admin for an
          invitation.
        </p>
      </details>
    </AuthShell>
  );
}
