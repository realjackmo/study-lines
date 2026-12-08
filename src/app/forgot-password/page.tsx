import type { Metadata } from "next";
import { AuthShell } from "@/components/brand";
import { ResetForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password · Study Lines" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <h1>Reset your password</h1>
      <p className="mute" style={{ margin: "8px 0 20px" }}>
        Enter your work email and we’ll send you a link to choose a new password.
      </p>
      <ResetForm />
    </AuthShell>
  );
}
