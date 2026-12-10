import { Suspense } from "react";
import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/auth-forms";
import { requireMe } from "@/lib/auth";

export const metadata: Metadata = { title: "Change password · Briefed" };

export default function ChangePasswordPage() {
  return (
    <section className="wrap acct">
      <h1>Change password</h1>
      <Suspense fallback={<p className="mute acct-for">&nbsp;</p>}>
        <ForWho />
      </Suspense>
      <div className="acct-card">
        <ChangePasswordForm />
      </div>
    </section>
  );
}

async function ForWho() {
  const me = await requireMe();
  return (
    <p className="mute acct-for">
      For <b>{me.email}</b>. You’ll stay signed in on this device.
    </p>
  );
}
