import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/legal-shell";
import { CONTACT_EMAIL } from "@/components/site-footer";

export const metadata: Metadata = { title: "Privacy Policy · Briefed" };

export default function PrivacyPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <LegalShell
      title="Privacy Policy"
      current="privacy"
      intro="This page explains what Briefed, part of Brikolage, keeps about you, why, and who can see it. We keep only what we need to run your courses."
    >
      <section>
        <h2>What we keep</h2>
        <ul>
          <li>
            <b>Account details:</b> your name, work email, department, job title and role.
          </li>
          <li>
            <b>Learning activity:</b> the lessons you open, your test and exam answers and scores, and your progress.
          </li>
          <li>
            <b>Change history:</b> when admins create or edit courses, we record who changed what and when.
          </li>
          <li>
            <b>Contact requests:</b> if you ask about Briefed on our home page, the name, work email, company
            and team size you enter, so we can reply. We email you a confirmation.
          </li>
          <li>
            <b>Sign-in:</b> a cookie that keeps you signed in.
          </li>
          <li>
            <b>Site usage:</b> Google Analytics cookies that count visits, which pages are viewed, and roughly where
            visitors come from. We send page addresses without search terms or ids, and never your name or email. We
            don’t use advertising cookies.
          </li>
        </ul>
      </section>
      <section>
        <h2>Why we keep it</h2>
        <p>
          To run your courses, save your progress, show admins how the team is doing, and keep the service secure. We
          don’t sell your data or use it for ads.
        </p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <ul>
          <li>
            <b>You</b> see your own courses, results and progress.
          </li>
          <li>
            <b>Admins in your organisation</b> see everyone’s progress and test results.
          </li>
          <li>
            <b>Service providers</b> that run Briefed for us: Supabase (database and sign-in), Vercel (hosting) and
            Resend (sending our emails).
          </li>
          <li>
            <b>Anthropic</b> receives course topics and drafts when an admin asks Claude to write a lesson. Your
            personal details and results are not sent.
          </li>
          <li>
            <b>Langfuse</b> stores those Claude requests and replies so we can check lesson quality and cost. They
            contain course content, not learners’ details or results.
          </li>
          <li>
            <b>Google</b> receives the site usage above through Google Analytics, with ad features and Google signals
            turned off.
          </li>
        </ul>
      </section>
      <section>
        <h2>How long we keep it</h2>
        <p>
          For as long as your account is active. When your admin removes your account, or you ask us to, we delete
          your account details and results.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>You can ask for a copy of your data, a correction, or deletion. Ask your admin, or write to {mail}.</p>
      </section>
      <section>
        <h2>How we protect it</h2>
        <p>
          All traffic is encrypted. Passwords are stored only as secure hashes. Database rules let each person see only
          what their role allows, and test answers are checked on the server.
        </p>
      </section>
      <section>
        <h2>Changes and contact</h2>
        <p>
          If this policy changes, the date at the top changes too. Questions: {mail}. The rules for using Briefed are
          in the <Link href="/terms">Terms of Use</Link>.
        </p>
      </section>
    </LegalShell>
  );
}
