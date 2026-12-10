import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { DevNav, Dot } from "@/components/dev/dev-nav";
import { requireDeveloper } from "@/lib/dev";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ConsoleError,
  consoleEnabled,
  estimate,
  getSpend,
  inputOf,
  rangeStart,
  type Range,
  type Scope,
  type SpendReport,
  type Tokens,
} from "@/lib/console";
import { PROMPTS, type PromptKey } from "@/lib/prompts";

export const metadata: Metadata = { title: "Usage and cost · Dev · Briefed" };

const RANGES: [Range, string][] = [
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["month", "This month"],
];

export default function UsagePage({ searchParams }: PageProps<"/admin/dev/usage">) {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening usage and cost…</div>}>
        <Usage searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

const usd = (n: number) => `$${n < 10 ? n.toFixed(2) : n.toFixed(n < 1000 ? 2 : 0)}`;
const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));

async function Usage({ searchParams }: { searchParams: PageProps<"/admin/dev/usage">["searchParams"] }) {
  await requireDeveloper();
  const sp = await searchParams;
  const range: Range = RANGES.some(([r]) => r === sp.r) ? (sp.r as Range) : "30d";
  const scope: Scope = sp.s === "org" ? "org" : "app";
  const link = (r: Range, s: Scope) => `/admin/dev/usage?r=${r}&s=${s}`;

  if (!consoleEnabled()) {
    return (
      <>
        <AdminHeader on="dev" />
        <DevNav on="usage" status={<><Dot ok={false} /> Claude Console not connected</>} />
        <section className="dev-card">
          <h2>Connect Claude Console</h2>
          <ol className="sm">
            <li>In Claude Console, open Settings → Admin keys and create an Admin key (it starts with sk-ant-admin01-).</li>
            <li>In Vercel, add it as ANTHROPIC_ADMIN_KEY under the project’s Environment Variables, then redeploy.</li>
          </ol>
          <p className="mute sm">Only an organization admin can create Admin keys. The key stays on the server.</p>
        </section>
      </>
    );
  }

  let report: SpendReport | null = null;
  let error = "";
  try {
    report = await getSpend(range, scope);
  } catch (e) {
    error = e instanceof ConsoleError ? e.message : "Claude Console couldn’t be read. Try again.";
    if (!(e instanceof ConsoleError)) console.error("[usage]", e);
  }

  // Briefed's own log of Claude calls, by feature, priced at the organization's rates.
  const { data: calls } = await createAdminClient()
    .from("ai_calls")
    .select("feature, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens")
    .gte("created_at", rangeStart(range).toISOString())
    .limit(5000);
  const features = new Map<string, { runs: number; cost: number; tokens: number }>();
  for (const c of calls ?? []) {
    const t: Tokens = {
      uncached_input_tokens: c.input_tokens,
      cache_read_input_tokens: c.cache_read_tokens,
      "cache_creation.ephemeral_5m_input_tokens": c.cache_write_tokens,
      "cache_creation.ephemeral_1h_input_tokens": 0,
      output_tokens: c.output_tokens,
    };
    const f = features.get(c.feature) ?? { runs: 0, cost: 0, tokens: 0 };
    f.runs += 1;
    f.tokens += inputOf(t) + t.output_tokens;
    f.cost += report ? estimate(report.rates, c.model, t) : 0;
    features.set(c.feature, f);
  }
  const featureRows = [...features].sort((a, b) => b[1].cost - a[1].cost || b[1].tokens - a[1].tokens);

  const t = report?.totals;
  const input = t ? inputOf(t) : 0;
  const max = Math.max(0.01, ...(report?.days ?? []).map((d) => d.cost));
  const label = RANGES.find(([r]) => r === range)![1].toLowerCase();

  return (
    <>
      <AdminHeader on="dev" />
      <DevNav
        on="usage"
        status={
          <>
            <Dot ok={!error} /> {error ? "Claude Console: problem reading" : "Claude Console connected"} ·{" "}
            <a href="https://platform.claude.com/usage" target="_blank" rel="noreferrer">
              Open Claude Console
            </a>
          </>
        }
      />

      <div className="dev-filters">
        <div role="group" aria-label="Period">
          {RANGES.map(([r, l]) => (
            <Link key={r} href={link(r, scope)} className={r === range ? "on" : ""} aria-current={r === range ? "true" : undefined}>
              {l}
            </Link>
          ))}
        </div>
        <div role="group" aria-label="Whose usage">
          <Link href={link(range, "app")} className={scope === "app" ? "on" : ""} aria-current={scope === "app" ? "true" : undefined}>
            Briefed’s key
          </Link>
          <Link href={link(range, "org")} className={scope === "org" ? "on" : ""} aria-current={scope === "org" ? "true" : undefined}>
            Whole organization
          </Link>
        </div>
      </div>

      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {report && scope === "app" && !report.appKey && (
        <p className="warn" role="alert">
          Briefed’s API key wasn’t found among the organization’s keys, so there is no usage to show for it. Check that
          ANTHROPIC_API_KEY belongs to the same organization as the Admin key, or switch to Whole organization.
        </p>
      )}

      {report && t && (
        <>
          <div className="kpis">
            <div className="hero">
              <span>Spend, {label}</span>
              <b>{usd(t.cost)}</b>
            </div>
            <div>
              <span>Input tokens</span>
              <b>{tok(input)}</b>
            </div>
            <div>
              <span>Output tokens</span>
              <b>{tok(t.output_tokens)}</b>
            </div>
            <div>
              <span>Input read from cache</span>
              <b>{input ? `${Math.round((t.cache_read_input_tokens / input) * 100)}%` : "—"}</b>
            </div>
          </div>

          <div className="dev-grid wide">
            <section className="dev-card">
              <h2>Cost per day</h2>
              <svg className="chart" viewBox="0 0 640 190" role="img" aria-label={`Cost per day, ${label}`}>
                {report.days.map((d, i) => {
                  const w = 640 / report!.days.length;
                  const h = (d.cost / max) * 150;
                  return (
                    <rect key={d.date} x={i * w + 2} y={160 - h} width={Math.max(2, w - 4)} height={Math.max(h, 1)} rx="3">
                      <title>{`${d.date}: ${usd(d.cost)}`}</title>
                    </rect>
                  );
                })}
                <line x1="0" y1="160.5" x2="640" y2="160.5" />
                <text x="0" y="182">
                  {report.days[0]?.date}
                </text>
                <text x="640" y="182" textAnchor="end">
                  {report.days.at(-1)?.date}
                </text>
              </svg>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Input</th>
                      <th>Output</th>
                      <th className="num">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.models.map((m) => (
                      <tr key={m.model}>
                        <td>
                          <b>{m.model}</b>
                        </td>
                        <td>{tok(inputOf(m.tokens))}</td>
                        <td>{tok(m.tokens.output_tokens)}</td>
                        <td className="num">{usd(m.cost)}</td>
                      </tr>
                    ))}
                    {!report.models.length && (
                      <tr>
                        <td colSpan={4} className="mute">
                          No usage in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="dev-side">
              <section className="dev-card">
                <h2>By feature</h2>
                {featureRows.length ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Feature</th>
                        <th>Runs</th>
                        <th>Per run</th>
                        <th className="num">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {featureRows.map(([f, v]) => (
                        <tr key={f}>
                          <td>
                            <b>{PROMPTS[f as PromptKey]?.title ?? f}</b>
                          </td>
                          <td>{v.runs}</td>
                          <td>{v.cost ? usd(v.cost / v.runs) : "—"}</td>
                          <td className="num">{v.cost ? usd(v.cost) : tok(v.tokens)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mute sm">Briefed starts logging its Claude calls from now on; they appear here.</p>
                )}
                <p className="mute sm">From Briefed’s log of each Claude call, priced at your organization’s rates.</p>
              </section>
              <section className="dev-card">
                <h2>About these numbers</h2>
                <p className="sm">
                  Totals come from Claude Console’s usage and cost reports. Usage shows up about 30 minutes after a call;
                  cost is counted per UTC day, so today may be incomplete.
                  {report.estimated &&
                    " Claude Console reports cost for the whole organization, so Briefed’s cost is worked out from its tokens at your organization’s rates."}
                </p>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}
