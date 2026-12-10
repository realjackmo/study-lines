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
        "anthropic-version": "2023-06-01",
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

function window(range: Range) {
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start =
    range === "month" ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) : today - (range === "7d" ? 6 : 29) * 86400000;
  return { start: new Date(start), end: new Date(today + 86400000) };
}

/** Rates in dollars per token, by model and token type, from the organization's own cost and usage. */
export type Rates = Map<string, Partial<Record<TokenType, number>>>;

export type AppKey = { id: string; name: string; workspaceId: string | null };

export type SpendReport = {
  range: Range;
  appKey: AppKey | null;
  days: { date: string; cost: number }[];
  totals: Tokens & { cost: number };
  models: { model: string; tokens: Tokens; cost: number }[];
  rates: Rates;
  /** "workspace": exact cost of the key's own workspace; "rates": the key's tokens at the organization's rates. */
  costFrom: "workspace" | "rates";
};

/** Finds the API key Briefed writes with, by matching the start and end of its hint. */
export async function findAppKey(): Promise<AppKey | null> {
  const mine = process.env.ANTHROPIC_API_KEY;
  if (!mine) return null;
  const out = await adminGet<{ data: (ApiKey & { workspace_id?: string | null })[] }>(`/v1/organizations/api_keys`, [
    ["limit", "100"],
  ]);
  for (const k of out.data ?? []) {
    const [head, tail] = (k.partial_key_hint ?? "").split("...");
    if (head && tail && mine.startsWith(head) && mine.endsWith(tail))
      return { id: k.id, name: k.name || k.id, workspaceId: k.workspace_id ?? null };
  }
  return null;
}

/**
 * Briefed's own usage and spend: usage filtered to Briefed's API key. Cost is exact when that key
 * has a workspace of its own with no other keys in it; otherwise it is worked out from the key's
 * tokens at the organization's own rates (the cost report can't be split by key).
 */
export async function getSpend(range: Range): Promise<SpendReport> {
  const { start, end } = window(range);
  const appKey = await findAppKey();
  const span: [string, string][] = [
    ["starting_at", start.toISOString()],
    ["ending_at", end.toISOString()],
    ["limit", "31"],
  ];
  const usageParams: [string, string][] = [...span, ["bucket_width", "1d"], ["group_by[]", "model"]];

  // A workspace counts as Briefed's own when no other active key lives in it.
  let ownWorkspace = false;
  if (appKey?.workspaceId) {
    const keys = await adminGet<{ data: (ApiKey & { workspace_id?: string | null })[] }>(`/v1/organizations/api_keys`, [
      ["limit", "100"],
      ["workspace_id", appKey.workspaceId],
    ]);
    ownWorkspace = (keys.data ?? []).every((k) => k.id === appKey.id || k.status !== "active");
  }

  const [orgUsage, cost, appUsage] = await Promise.all([
    allPages<UsageRow>(`/v1/organizations/usage_report/messages`, usageParams),
    allPages<CostRow & { workspace_id?: string | null }>(`/v1/organizations/cost_report`, [
      ...span,
      ["group_by[]", "description"],
      ["group_by[]", "workspace_id"],
    ]),
    appKey
      ? allPages<UsageRow>(`/v1/organizations/usage_report/messages`, [...usageParams, ["api_key_ids[]", appKey.id]])
      : Promise.resolve([] as Bucket<UsageRow>[]),
  ]);

  // Organization tokens and cost per model and token type give the rates.
  const orgTokens = new Map<string, Tokens>();
  for (const b of orgUsage)
    for (const r of b.results) {
      const model = r.model ?? "";
      orgTokens.set(model, add(orgTokens.get(model) ?? zero(), tokensOf(r)));
    }
  const orgCost = new Map<string, Partial<Record<TokenType, number>>>();
  const wsByDay = new Map<string, number>();
  const wsByModel = new Map<string, number>();
  for (const b of cost) {
    const day = b.starting_at.slice(0, 10);
    for (const r of b.results) {
      const dollars = Number(r.amount ?? 0) / COST_DIVISOR;
      const model = r.model ?? "";
      const tt = r.token_type as TokenType | undefined;
      if (model && tt && TOKEN_TYPES.includes(tt)) {
        const m = orgCost.get(model) ?? {};
        m[tt] = (m[tt] ?? 0) + dollars;
        orgCost.set(model, m);
      }
      if (ownWorkspace && r.workspace_id === appKey?.workspaceId) {
        wsByDay.set(day, (wsByDay.get(day) ?? 0) + dollars);
        const label = model || r.description || "Other";
        wsByModel.set(label, (wsByModel.get(label) ?? 0) + dollars);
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
  for (let d = start.getTime(); d < end.getTime(); d += 86400000) days.push({ date: new Date(d).toISOString().slice(0, 10), cost: 0 });

  const totals = { ...zero(), cost: 0 };
  const models = new Map<string, { tokens: Tokens; cost: number }>();
  for (const b of appUsage) {
    const day = b.starting_at.slice(0, 10);
    for (const r of b.results) {
      const t = tokensOf(r);
      const model = r.model ?? "unknown";
      const m = models.get(model) ?? { tokens: zero(), cost: 0 };
      add(m.tokens, t);
      add(totals, t);
      models.set(model, m);
      if (!ownWorkspace) {
        const c = estimate(rates, model, t);
        m.cost += c;
        totals.cost += c;
        const dd = days.find((x) => x.date === day);
        if (dd) dd.cost += c;
      }
    }
  }
  if (ownWorkspace) {
    for (const dd of days) dd.cost = wsByDay.get(dd.date) ?? 0;
    totals.cost = [...wsByDay.values()].reduce((a, b) => a + b, 0);
    for (const [model, m] of models) m.cost = wsByModel.get(model) ?? 0;
  }
  return {
    range,
    appKey,
    days,
    totals,
    models: [...models].map(([model, m]) => ({ model, ...m })).sort((a, b) => b.cost - a.cost),
    rates,
    costFrom: ownWorkspace ? "workspace" : "rates",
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
