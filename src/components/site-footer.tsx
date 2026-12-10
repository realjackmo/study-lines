import Link from "next/link";

export const CONTACT_EMAIL = "hi@briefedwork.com";

/** Copyright, legal links and the contact address. `current` marks the legal page being viewed. */
export function SiteFooter({ current, wrap = true }: { current?: "terms" | "privacy"; wrap?: boolean }) {
  const inner = (
    <div className="foot-in">
      <span>© 2026 Briefed · Part of Brikolage</span>
      <nav aria-label="Legal">
        <Link href="/terms" aria-current={current === "terms" ? "page" : undefined}>
          Terms of Use
        </Link>
        <Link href="/privacy" aria-current={current === "privacy" ? "page" : undefined}>
          Privacy Policy
        </Link>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </nav>
    </div>
  );
  return <footer className="foot">{wrap ? <div className="wrap">{inner}</div> : inner}</footer>;
}
