import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/legal-shell";
import { CONTACT_EMAIL } from "@/components/site-footer";

export const metadata: Metadata = { title: "Terms of Use · Briefed" };

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Use"
      current="terms"
      intro="Briefed is a learning portal for teams, and part of Brikolage. These terms cover your use of briefedwork.com. By signing in, you agree to them."
    >
      <section>
        <h2>1. Your account</h2>
        <p>
          Accounts are created by invitation from your organisation’s admin. Keep your password to yourself: you are
          responsible for what happens under your account. If you think someone else has used it, tell your admin or
          write to {CONTACT_EMAIL}.
        </p>
      </section>
      <section>
        <h2>2. What admins can do</h2>
        <p>
          Admins in your organisation can invite people, change roles, create and publish courses, and see each
          person’s progress and test results.
        </p>
      </section>
      <section>
        <h2>3. Course content</h2>
        <p>
          Courses are for learning. Some lessons are drafted with AI (Claude, by Anthropic) and reviewed by admins, so
          they can still contain mistakes. Don’t treat a lesson as professional, legal, medical or financial advice.
        </p>
      </section>
      <section>
        <h2>4. Fair use</h2>
        <p>
          Please don’t share your account, try to reach other people’s data, share test answers, disrupt the service,
          or add content that is unlawful or that you don’t have the right to use.
        </p>
      </section>
      <section>
        <h2>5. Who owns what</h2>
        <p>
          The Briefed software, name and design belong to Brikolage. Courses your organisation writes belong to your
          organisation.
        </p>
      </section>
      <section>
        <h2>6. Availability</h2>
        <p>
          We work to keep Briefed running and accurate, but we can’t promise it will always be available or free of
          errors. To the extent the law allows, Briefed is provided as is.
        </p>
      </section>
      <section>
        <h2>7. Ending access</h2>
        <p>Your admin can remove your account at any time. We may suspend an account that breaks these terms.</p>
      </section>
      <section>
        <h2>8. Changes</h2>
        <p>
          We may update these terms. The date at the top shows the latest version, and we’ll mention bigger changes in
          the app.
        </p>
      </section>
      <section>
        <h2>9. Contact</h2>
        <p>
          Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. How we handle your
          data is in the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </LegalShell>
  );
}
