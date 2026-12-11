import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

/** The Signal mark: three lines filling up, like a learner's progress. */
export function BrandMark() {
  return (
    <svg viewBox="0 0 88 88" aria-hidden="true">
      <rect width="88" height="88" rx="26" fill="#0E3B2E" />
      <rect x="18" y="24" width="52" height="9" rx="4.5" fill="#C8F169" />
      <rect x="18" y="40" width="38" height="9" rx="4.5" fill="#C8F169" />
      <rect x="18" y="56" width="22" height="9" rx="4.5" fill="#FFFFFF" opacity=".55" />
    </svg>
  );
}

const ROWS: { w: number; done: number; color: string }[] = [
  { w: 420, done: 420, color: "#C8F169" },
  { w: 360, done: 250, color: "#C8F169" },
  { w: 460, done: 140, color: "#FF8A6B" },
  { w: 300, done: 0, color: "#5FD8BD" },
];

/** The sign-in illustration: course lines filling up as people learn. */
export function LoginArt() {
  return (
    <svg viewBox="0 0 520 330" role="img" aria-label="Course progress filling up as people learn">
      {ROWS.map((r, i) => {
        const y = 30 + i * 78;
        return (
          <g key={i}>
            <rect x="20" y={y} width={r.w} height="22" rx="11" fill="#FFFFFF" opacity=".12" />
            {r.done > 0 && <rect x="20" y={y} width={r.done} height="22" rx="11" fill={r.color} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Two-column sign-in layout: the illustration on the left, a form card on the right. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="login">
      <div className="lg-art">
        <Link className="brand2" href="/" aria-label="Briefed home">
          <BrandMark />
          <span>briefed</span>
        </Link>
        <LoginArt />
        <p>
          <b style={{ color: "#C8F169" }}>Short time. Long game.</b> Fewer than 1 in 10 people finish a long
          online course. You&rsquo;ll finish this one in 30 minutes, and know enough to lead the conversation, not just
          follow it.
        </p>
      </div>
      <div className="lg-form">
        <div className="lg-main">
          <div className="lg-card">{children}</div>
        </div>
        <SiteFooter wrap={false} />
      </div>
    </main>
  );
}
