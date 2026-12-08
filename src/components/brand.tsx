export function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M3 25H11L22 14H29" fill="none" stroke="#0a5cff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="11" cy="25" r="3.6" fill="#fff" stroke="#121519" strokeWidth="2" />
      <circle cx="22" cy="14" r="3.6" fill="#fff" stroke="#121519" strokeWidth="2" />
    </svg>
  );
}

const STOPS = [
  [20, 90], [190, 90], [290, 190], [500, 190], [20, 330], [150, 330], [330, 230],
  [500, 140], [120, 20], [240, 400], [20, 250], [90, 250], [500, 350],
];

/** The metro map on the sign-in screens. */
export function LoginArt() {
  return (
    <svg viewBox="0 0 520 420" role="img" aria-label="Metro map of course lines">
      <g fill="none" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 90H190L290 190H500" stroke="#0a5cff" />
        <path d="M20 330H150L250 230H330L420 140H500" stroke="#e6261f" />
        <path d="M120 20V120L240 240V400" stroke="#00a05a" />
        <path d="M20 250H90L190 350H500" stroke="#ffb400" />
      </g>
      <g fill="#0e1116" stroke="#fff" strokeWidth="5">
        {STOPS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="11" />
        ))}
      </g>
      <g fill="#fff" stroke="#0e1116" strokeWidth="5">
        <circle cx="240" cy="240" r="20" />
        <circle cx="240" cy="240" r="7" fill="#0e1116" />
      </g>
    </svg>
  );
}

/** Two-column sign-in layout: the map on the left, a form card on the right. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="login">
      <div className="lg-art">
        <div className="brand2">
          <BrandMark />
          <span>Study Lines</span>
        </div>
        <LoginArt />
        <p>Courses, lessons and tests for your team. Every course is a line; every lesson a station.</p>
      </div>
      <div className="lg-form">
        <div className="lg-card">{children}</div>
      </div>
    </main>
  );
}
