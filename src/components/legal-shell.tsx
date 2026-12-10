import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";

/** Public page layout for the Terms of Use and Privacy Policy. */
export function LegalShell({
  title,
  current,
  intro,
  children,
}: {
  title: string;
  current: "terms" | "privacy";
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="legal-page">
      <header className="top">
        <div className="wrap top-in">
          <Link className="brand" href="/">
            <BrandMark />
            <span>briefed</span>
          </Link>
          <Link className="btn c" href="/login">
            Sign in
          </Link>
        </div>
      </header>
      <main className="legal">
        <div>
          <h1>{title}</h1>
          <p className="mute">Last updated December 10, 2026</p>
        </div>
        <p className="legal-intro">{intro}</p>
        {children}
      </main>
      <SiteFooter current={current} />
    </div>
  );
}
