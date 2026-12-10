import Link from "next/link";

const PAGES = [
  ["prompts", "Prompts", "/admin/dev/prompts"],
  ["evals", "Evals", "/admin/dev/evals"],
  ["usage", "Usage and cost", "/admin/dev/usage"],
  ["requests", "Requests", "/admin/dev/requests"],
] as const;

/** Prompts · Evals · Usage and cost · Requests, plus where the page's data comes from. */
export function DevNav({ on, status }: { on: (typeof PAGES)[number][0]; status: React.ReactNode }) {
  return (
    <div className="dev-sub">
      <nav aria-label="Dev pages">
        {PAGES.map(([k, label, href]) => (
          <Link key={k} href={href} className={k === on ? "on" : ""} aria-current={k === on ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <span className="dev-status">{status}</span>
    </div>
  );
}

export function Dot({ ok }: { ok: boolean }) {
  return <span className={`dot ${ok ? "ok" : "off"}`} aria-hidden="true" />;
}
