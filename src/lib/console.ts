import "server-only";

// Claude Console usage and cost, from the Admin API (Usage and Cost API). Needs ANTHROPIC_ADMIN_KEY,
// an organization Admin key (sk-ant-admin01-...). Server only: the key can read the whole organization.

export const consoleEnabled = () => !!process.env.ANTHROPIC_ADMIN_KEY;

// The cost report returns amounts as decimal strings in the lowest currency unit (US cents).
const COST_DIVISOR = 100;

export class ConsoleError extends Error {}

type Bucket<R> = { starting_at: string; ending_at: string; results: R[] };
type Page<R> = { data: Bucket<R>[]; has_more: boolean; next_page?: string | null };

type UsageRow = {
  model?: string | null;
  api_key_id?: string | null;
  uncached_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
  cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number };
};
type CostRow = { amount?: string; currency?: string; description?: string; model?: string | null; token_type?: string | null };
type ApiKey = { id: string; name?: string; partial_key_hint?: string; status?: string };

async function adminGet<T>(path: string, params: [string, string][]): Promise<T> {
  const key = process.env.ANTHROPIC_ADMIN_KEY;
  if (!key) throw new ConsoleError("Claude Console isn’t connected yet. Add ANTHROPIC_ADMIN_KEY in Vercel.");
  const qs = new URLSearchParams(params).toString();
  let res: Response;
  try {
    res = await fetch(`https://api.anthropic.com${path}${qs ? `?${qs}` : ""}`, {
      headers: {
        "x-api-key": key,
        "anthropic-version": "2026-10-21",
        "user-agent": "Briefed/1.0 (https://briefedwork.com)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ConsoleError("Claude Console didn’t answer. Try again in a moment.");
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403)
      throw new ConsoleError("Claude Console rejected the key. ANTHROPIC_ADMIN_KEY must be an organization Admin key.");
    throw new ConsoleError(`Claude Console error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

async function allPages<R>(path: string, params: [string, string][]): Promise<Bucket<R>[]> {
  const out: Bucket<R>[] = [];
  let page: string | undefined;
  for (let i = 0; i < 10; i++) {
    const p = await adminGet<Page<R>>(path, page ? [...params, ["page", page]] : params);
    out.push(...(p.data ?? []));
    if (!p.has_more || !p.next_page) break;
    page = p.next_page;
  }
  return out;
}

// ---------- token types ----------

export const TOKEN_TYPES = [
  "uncached_input_tokens",
  "cache_read_input_tokens",
  "cache_creation.ephemeral_5m_input_tokens",
  "cache_creation.ephemeral_1h_input_tokens",
  "output_tokens",
] as const;
type TokenType = (typeof TOKEN_TYPES)[number];
export type Tokens = Record<TokenType, number>;
const zero = (): Tokens => Object.fromEntries(TOKEN_TYPES.map((t) => [t, 0])) as Tokens;
const tokensOf = (r: UsageRow): Tokens => ({
  uncached_input_tokens: r.uncached_input_tokens ?? 0,
  cache_read_input_tokens: r.cache_read_input_tokens ?? 0,
  "cache_creation.ephemeral_5m_input_tokens": r.cache_creation?.ephemeral_5m_input_tokens ?? 0,
  "cache_creation.ephemeral_1h_input_tokens": r.cache_creation?.ephemeral_1h_input_tokens ?? 0,
  output_tokens: r.output_tokens ?? 0,
});
const add = (a: Tokens, b: Tokens) => {
  for (const t of TOKEN_TYPES) a[t] += b[t];
  return a;
};
export const inputOf = (t: Tokens) =>
  t.uncached_input_tokens + t.cache_read_input_tokens + t["cache_creation.ephemeral_5m_input_tokens"] + t["cache_creation.ephemeral_1h_input_tokens"];

// ---------- report ----------

export type Range = "7d" | "30d" | "month";
export type Scope = "app" | "org";

function window(range: Range) {
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start =
    range === "month" ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) : today - (range === "7d" ? 6 : 29) * 86400000;
  return { start: new Date(start), end: new Date(today + 86400000) };
}

/** Rates in dollars per token, by model and token type, from the organization's own cost and usage. */
export type Rates = Map<string, Partial<Record<TokenType, number>>>;

export type SpendReport = {
  range: Range;
  scope: Scope;
  appKey: { id: string; name: string } | null;
  days: { date: string; cost: number }[];
  totals: Tokens & { cost: number };
  models: { model: string; tokens: Tokens; cost: number }[];
  rates: Rates;
  estimated: boolean; // app scope: cost worked out from the organization's rates
};

/** Finds the API key Briefed writes with, by matching the start and end of its hint. */
async function findAppKey(): Promise<{ id: string; name: string } | null> {
  const mine = process.env.ANTHROPIC_API_KEY;
  if (!mine) return null;
  const out = await adminGet<{ data: ApiKey[] }>(`/v1/organizations/api_keys`, [["limit", "100"]]);
  for (const k of out.data ?? []) {
    const hint = k.partial_key_hint ?? "";
    const [head, tail] = hint.split("...");
    if (head && tail && mine.startsWith(head) && mine.endsWith(tail)) return { id: k.id, name: k.name || k.id };
  }
  return null;
}

export async function getSpend(range: Range, scope: Scope): Promise<SpendReport> {
  const { start, end } = window(range);
  const base: [string, string][] = [
    ["starting_at", start.toISOString()],
    ["ending_at", end.toISOString()],
    ["bucket_width", "1d"],
    ["limit", "31"],
  ];
  const appKey = scope === "app" ? await findAppKey() : null;
  const [orgUsage, cost, appUsage] = await Promise.all([
    allPages<UsageRow>(`/v1/organizations/usage_report/messages`, [...base, ["group_by[]", "model"]]),
    allPages<CostRow>(`/v1/organizations/cost_report`, [
      ["starting_at", start.toISOString()],
      ["ending_at", end.toISOString()],
      ["group_by[]", "description"],
      ["limit", "31"],
    ]),
    appKey
      ? allPages<UsageRow>(`/v1/organizations/usage_report/messages`, [
          ...base,
          ["group_by[]", "model"],
          ["api_key_ids[]", appKey.id],
        ])
      : Promise.resolve(null),
  ]);

  // Organization tokens and cost per model and token type, for the rates.
  const orgTokens = new Map<string, Tokens>();
  for (const b of orgUsage)
    for (const r of b.results) {
      const model = r.model ?? "";
      orgTokens.set(model, add(orgTokens.get(model) ?? zero(), tokensOf(r)));
    }
  const orgCost = new Map<string, Partial<Record<TokenType, number>>>();
  const costByDay = new Map<string, number>();
  const costByModel = new Map<string, number>();
  for (const b of cost) {
    const day = b.starting_at.slice(0, 10);
    for (const r of b.results) {
      const dollars = Number(r.amount ?? 0) / COST_DIVISOR;
      costByDay.set(day, (costByDay.get(day) ?? 0) + dollars);
      const model = r.model ?? "";
      costByModel.set(model || r.description || "Other", (costByModel.get(model || r.description || "Other") ?? 0) + dollars);
      const tt = r.token_type as TokenType | undefined;
      if (model && tt && TOKEN_TYPES.includes(tt)) {
        const m = orgCost.get(model) ?? {};
        m[tt] = (m[tt] ?? 0) + dollars;
        orgCost.set(model, m);
      }
    }
  }
  const rates: Rates = new Map();
  for (const [model, byType] of orgCost) {
    const t = orgTokens.get(model);
    const r: Partial<Record<TokenType, number>> = {};
    for (const tt of TOKEN_TYPES) if (t?.[tt] && byType[tt]) r[tt] = byType[tt]! / t[tt];
    rates.set(model, r);
  }

  const days: { date: string; cost: number }[] = [];
  for (let d = start.getTime(); d < Math.min(end.getTime(), Date.now() + 86400000); d += 86400000)
    days.push({ date: new Date(d).toISOString().slice(0, 10), cost: 0 });

  const usage = scope === "app" ? appUsage : orgUsage;
  const totals = { ...zero(), cost: 0 };
  const models = new Map<string, { tokens: Tokens; cost: number }>();
  if (usage) {
    for (const b of usage) {
      const day = b.starting_at.slice(0, 10);
      for (const r of b.results) {
        const t = tokensOf(r);
        const model = r.model ?? "unknown";
        const m = models.get(model) ?? { tokens: zero(), cost: 0 };
        add(m.tokens, t);
        models.set(model, m);
        add(totals, t);
        if (scope === "app") {
          const c = estimate(rates, model, t);
          m.cost += c;
          totals.cost += c;
          const dd = days.find((x) => x.date === day);
          if (dd) dd.cost += c;
        }
      }
    }
  }
  if (scope === "org") {
    for (const dd of days) dd.cost = costByDay.get(dd.date) ?? 0;
    totals.cost = [...costByDay.values()].reduce((a, b) => a + b, 0);
    for (const [model, m] of models) m.cost = costByModel.get(model) ?? 0;
  }
  return {
    range,
    scope,
    appKey,
    days,
    totals,
    models: [...models].map(([model, m]) => ({ model, ...m })).sort((a, b) => b.cost - a.cost),
    rates,
    estimated: scope === "app",
  };
}

/** Dollars for some tokens of one model, at the organization's own rates (0 where no rate is known yet). */
export function estimate(rates: Rates, model: string, t: Tokens) {
  const r = rates.get(model);
  if (!r) return 0;
  return TOKEN_TYPES.reduce((sum, tt) => sum + (r[tt] ?? 0) * t[tt], 0);
}

export function rangeStart(range: Range) {
  return window(range).start;
}
