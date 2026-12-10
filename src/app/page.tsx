import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { ContactDialog } from "@/components/landing/contact-dialog";
import { LANDING_HTML } from "@/components/landing/landing-html";
import { firstName, getMe, startPage } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Briefed: different people, one way of working",
  description:
    "Turn how your company works into short courses. Any manager can create one in 10 minutes, and everyone finishes it in 30.",
};

/** The public landing page. Everyone lands here; the top bar shows whether you're signed in. */
export default function LandingPage() {
  return (
    <div className="lp-lp">
      <div className="lp-wrap">
        <header className="lp-nav">
          <Link className="lp-brand" href="/" aria-label="Briefed home">
            <BrandMark />
            <span>briefed</span>
          </Link>
          <nav className="lp-navlinks" aria-label="Main">
            <a className="lp-txt" href="#how">
              How it works
            </a>
            <Suspense fallback={<SignInLink />}>
              <Account />
            </Suspense>
          </nav>
        </header>
      </div>
      {/* Static sections, generated from the design canvas. */}
      <div dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
      <ContactDialog />
    </div>
  );
}

function SignInLink() {
  return (
    <Link className="lp-btn lp-ghost lp-sm" href="/login">
      Sign in
    </Link>
  );
}

async function Account() {
  const me = await getMe();
  if (!me) return <SignInLink />;
  const name = firstName(me);
  return (
    <>
      <span className="lp-signed" title={`Signed in as ${me.email}`}>
        <span className="lp-av lp-avsm" aria-hidden="true">
          {name[0]}
        </span>
        <span className="lp-signed-t">
          Signed in as <b>{name}</b>
        </span>
      </span>
      <Link className="lp-btn lp-pri lp-sm" href={startPage(me.role)}>
        Open dashboard
      </Link>
    </>
  );
}
