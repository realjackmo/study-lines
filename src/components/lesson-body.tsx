import { Fmt, Paras } from "./fmt";
import { FURTHER_LABEL, host, isHttps } from "@/lib/content";
import type { Block, Diagram, DiagramStep, Extra, Further, LessonContent, Resource, Source } from "@/lib/types";

// Server-rendered lesson: blocks, diagrams, the optional "Go deeper" aside, "Take it further"
// recommendations and the sources list. Ported from the prototype's blk()/diagram()/deep()/furHtml()/srcHtml().

const s = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
const lab = (x: DiagramStep | unknown) =>
  typeof x === "string" ? x.slice(0, 90) : s((x as { label?: string; text?: string })?.label ?? (x as { text?: string })?.text, 90);
const note = (x: unknown) => {
  const n = x && typeof x === "object" ? s((x as { note?: string }).note, 160) : "";
  return n ? <small>{n}</small> : null;
};
const list = <T,>(x: T[] | undefined | unknown, n: number): T[] => (Array.isArray(x) ? (x as T[]).slice(0, n) : []);

function Arrow() {
  return (
    <svg className="ar" viewBox="0 0 30 16" aria-hidden="true">
      <path d="M0 8H19" stroke="currentColor" strokeWidth="4" />
      <path d="M17 1.5L29 8L17 14.5Z" fill="currentColor" />
    </svg>
  );
}

export function DiagramView({ d }: { d?: Diagram }) {
  if (!d || typeof d !== "object") return null;
  const kind = s(d.kind, 12);
  let inner: React.ReactNode = null;
  if (kind === "flow" || kind === "cycle") {
    const steps = list<DiagramStep>(d.steps, 6);
    if (!steps.length) return null;
    inner = (
      <>
        <div className="flow">
          {steps.map((st, i) => (
            <span key={i} style={{ display: "contents" }}>
              {i > 0 && <Arrow />}
              <div className="nd">
                <b>{lab(st)}</b>
                {note(st)}
              </div>
            </span>
          ))}
        </div>
        {kind === "cycle" && (
          <div className="loop">
            <span>repeat from step 1</span>
          </div>
        )}
      </>
    );
  } else if (kind === "layers") {
    const layers = list<DiagramStep>(d.layers, 7);
    if (!layers.length) return null;
    inner = (
      <div className="lys">
        {layers.map((l, i) => (
          <div
            key={i}
            className={`ly${i ? "" : " top"}`}
            style={{ "--k": `${i ? Math.max(8, 48 - (i - 1) * 12) : 100}%` } as React.CSSProperties}
          >
            <b>{lab(l)}</b>
            {note(l)}
          </div>
        ))}
      </div>
    );
  } else if (kind === "compare") {
    const side = (x: Diagram["left"], cl: string) => (
      <div>
        <b className={`ch ${cl}`}>{s(x?.title, 60)}</b>
        <ul>
          {list<string>(x?.items, 8).map((y, i) => (
            <li key={i}>
              <Fmt text={s(y, 200)} />
            </li>
          ))}
        </ul>
      </div>
    );
    inner = (
      <div className="cmp">
        {side(d.left, "a")}
        {side(d.right, "b")}
      </div>
    );
  } else if (kind === "bars") {
    const items = list<unknown>(d.items, 10)
      .map((x) => ({ l: lab(x), v: Number((x as { value?: unknown })?.value) }))
      .filter((x) => Number.isFinite(x.v) && x.v >= 0);
    if (!items.length) return null;
    const max = Math.max(...items.map((x) => x.v)) || 1;
    const unit = s(d.unit, 16);
    inner = (
      <div className="bars">
        {items.map((x, i) => (
          <div className="br" key={i}>
            <span>{x.l}</span>
            <span className="bt">
              <i style={{ width: `${((x.v / max) * 100).toFixed(1)}%` }} />
            </span>
            <span className="bv">
              {x.v.toLocaleString("en-US", { maximumFractionDigits: 2 })}
              {unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}
            </span>
          </div>
        ))}
      </div>
    );
  } else if (kind === "tokens") {
    const items = list<unknown>(d.items, 24);
    if (!items.length) return null;
    inner = (
      <div className="tks">
        {items.map((x, i) => {
          const sub = x && typeof x === "object" ? s((x as { sub?: string }).sub, 24) : "";
          return (
            <span key={i} className={`tk t${i % 2}`}>
              <b>{typeof x === "string" ? x.slice(0, 40) : s((x as { text?: string })?.text, 40)}</b>
              {sub && <small>{sub}</small>}
            </span>
          );
        })}
      </div>
    );
  } else if (kind === "tree") {
    const kids = list<NonNullable<Diagram["children"]>[number]>(d.children, 6);
    inner = (
      <div className="tree">
        <div className="tr-root">{s(d.root, 80)}</div>
        {kids.length > 0 && (
          <div className="tr-kids">
            {kids.map((k, i) => (
              <div className="tr-k" key={i}>
                <b>{lab(k)}</b>
                {list<string>(k?.items, 6).length > 0 && (
                  <ul>
                    {list<string>(k?.items, 6).map((y, j) => (
                      <li key={j}>{s(y, 120)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  } else return null;
  return (
    <figure className="dg">
      {d.title && <div className="dt">{s(d.title, 140)}</div>}
      {inner}
      {d.caption && <figcaption>{s(d.caption, 300)}</figcaption>}
    </figure>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case "p":
      return <Paras text={b.text} />;
    case "h":
      return (
        <h2>
          <Fmt text={s(b.text, 200)} />
        </h2>
      );
    case "list":
    case "steps": {
      const items = list<string>(b.items, 14).map((x) => s(x, 600)).filter((x) => x.trim());
      if (!items.length) return null;
      const L = b.t === "list" ? "ul" : "ol";
      return (
        <L>
          {items.map((x, i) => (
            <li key={i}>
              <Fmt text={x} />
            </li>
          ))}
        </L>
      );
    }
    case "key":
      return (
        <div className="key">
          <span>Key idea</span>
          <p>
            <Fmt text={s(b.text, 800)} />
          </p>
        </div>
      );
    case "example":
      return (
        <div className="exm">
          <span>Example{b.title ? `: ${s(b.title, 140)}` : ""}</span>
          <Paras text={b.text} />
        </div>
      );
    case "code":
      return (
        <pre>
          <code>{s(b.text, 6000)}</code>
        </pre>
      );
    case "diagram": {
      // Some prototype lessons keep the caption on the block rather than inside the diagram.
      const cap = (b as { caption?: string }).caption;
      return <DiagramView d={b.d && cap && !b.d.caption ? { ...b.d, caption: cap } : b.d} />;
    }
  }
  return null;
}

function Deeper({ x }: { x: Extra }) {
  if (!x.text && !x.points.length) return null;
  return (
    <aside className="deep">
      <div className="deep-h">
        <span className="ic" aria-hidden="true" />
        <div>
          <span className="lbl">Go deeper · optional</span>
          <h2>
            <Fmt text={x.title || "Beyond the basics"} />
          </h2>
        </div>
      </div>
      {x.why && (
        <p className="why">
          <b>Why read this:</b> <Fmt text={x.why} />
        </p>
      )}
      <Paras text={x.text} />
      {x.points.length > 0 && (
        <ul>
          {x.points.map((p, i) => (
            <li key={i}>
              <Fmt text={p} />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

const FIND: Partial<Record<Further["type"], [string, string]>> = {
  video: ["https://www.youtube.com/results?search_query=", "Find on YouTube"],
  podcast: ["https://www.google.com/search?q=podcast+", "Find the podcast"],
  book: ["https://www.google.com/search?tbm=bks&q=", "Find the book"],
};

function FurtherLink({ f }: { f: Further }) {
  if (isHttps(f.url))
    return (
      <a className="go" href={f.url} target="_blank" rel="noopener noreferrer">
        Open
      </a>
    );
  const [base, label] = FIND[f.type] ?? ["https://www.google.com/search?q=", "Search for it"];
  return (
    <a className="go" href={base + encodeURIComponent(`${f.title} ${f.author}`.trim())} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

function TakeItFurther({ further, edited, admin }: { further: Further[]; edited: boolean; admin: boolean }) {
  if (!further.length)
    return admin ? (
      <section className="fur">
        <h2>Take it further</h2>
        <p className="mute sm">No recommendations yet. Add them with “Edit text and test”.</p>
      </section>
    ) : null;
  return (
    <section className="fur">
      <h2>Take it further</h2>
      <p className="mute sm" style={{ margin: "0 0 14px" }}>
        Books, articles, videos and podcasts to reach the next level on this topic.
      </p>
      <div className="fgrid">
        {further.map((f, i) => (
          <div className="rc" key={i}>
            <span className={`ft ft-${f.type}`}>{FURTHER_LABEL[f.type]}</span>
            <b>{f.title}</b>
            {f.author && <small>{f.author}</small>}
            {f.why && <p>{f.why}</p>}
            <FurtherLink f={f} />
          </div>
        ))}
      </div>
      <p className="mute sm" style={{ margin: "12px 0 0" }}>
        Suggested by Claude{edited ? " and reviewed by an admin" : ""}. “Find” links open a search, because Claude
        doesn’t guess exact video or episode links.
      </p>
    </section>
  );
}

export function ResLink({ r }: { r: { title: string; url: string } }) {
  const t = r.title || host(r.url) || "Untitled";
  return isHttps(r.url) ? (
    <a href={r.url} target="_blank" rel="noopener noreferrer">
      {t}
    </a>
  ) : (
    <b>{t}</b>
  );
}

function Sources({ team, sources, edited, admin }: { team: Resource[]; sources: Source[]; edited: boolean; admin: boolean }) {
  if (!team.length && !sources.length)
    return admin ? (
      <section className="src">
        <h2>Sources for this lesson</h2>
        <p className="mute sm">None listed yet. Add them with “Edit text and test”.</p>
      </section>
    ) : null;
  return (
    <section className="src">
      <h2>Sources for this lesson</h2>
      {team.length > 0 && (
        <>
          <h3>Recommended by your team</h3>
          <ul className="rl">
            {team.map((r, i) => (
              <li key={i}>
                <div>
                  <ResLink r={r} />
                  {r.note && <small>{r.note}</small>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {sources.length > 0 && (
        <>
          <h3>References used to write it</h3>
          <ul className="rl">
            {sources.map((src, i) => {
              const meta = [src.author, src.year].filter(Boolean).join(", ");
              return (
                <li key={i}>
                  <div>
                    <ResLink r={src} />
                    {(meta || src.note) && (
                      <small>
                        {meta}
                        {meta && src.note ? " · " : ""}
                        {src.note}
                      </small>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mute sm">
            Listed by Claude from its own knowledge{edited ? " and reviewed by an admin" : ""}. Check a reference before
            relying on it.
          </p>
        </>
      )}
    </section>
  );
}

export function LessonBody({
  content,
  team,
  edited,
  admin,
}: {
  content: LessonContent;
  team: Resource[];
  edited: boolean;
  admin: boolean;
}) {
  return (
    <>
      {content.body.map((b, i) => (
        <BlockView b={b} key={i} />
      ))}
      <Deeper x={content.extra} />
      <TakeItFurther further={content.further} edited={edited} admin={admin} />
      <Sources team={team} sources={content.sources} edited={edited} admin={admin} />
    </>
  );
}
