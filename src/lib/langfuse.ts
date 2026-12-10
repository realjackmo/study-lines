import "server-only";

// Langfuse over its public REST API (Basic auth with the project's public and secret keys).
// Switched on by LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY; LANGFUSE_BASE_URL picks the region.

export const langfuseEnabled = () => !!(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);

export const langfuseBase = () =>
  (process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || "https://us.cloud.langfuse.com").replace(/\/$/, "");

export class LangfuseError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function lf<T>(path: string, init?: { method?: string; body?: unknown; timeoutMs?: number }): Promise<T> {
  if (!langfuseEnabled()) throw new LangfuseError("Langfuse isn’t connected yet.");
  const auth = Buffer.from(`${process.env.LANGFUSE_PUBLIC_KEY}:${process.env.LANGFUSE_SECRET_KEY}`).toString("base64");
  let res: Response;
  try {
    res = await fetch(langfuseBase() + path, {
      method: init?.method ?? "GET",
      headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(init?.timeoutMs ?? 8000),
    });
  } catch {
    throw new LangfuseError("Langfuse didn’t answer. Try again in a moment.");
  }
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    if (res.status === 401 || res.status === 403)
      throw new LangfuseError("Langfuse rejected the keys. Check LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY.", res.status);
    throw new LangfuseError(`Langfuse error ${res.status}${text ? `: ${text}` : ""}`, res.status);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

// ---------- prompts ----------

export type LfPrompt = {
  name: string;
  version: number;
  prompt: string;
  labels: string[];
  commitMessage?: string | null;
  createdAt?: string;
  updatedAt?: string;
};
export type LfPromptMeta = { name: string; versions: number[]; labels: string[]; lastUpdatedAt?: string };

const enc = encodeURIComponent;

export async function listPrompts() {
  const out = await lf<{ data: LfPromptMeta[] }>(`/api/public/v2/prompts?limit=100`);
  return out.data ?? [];
}

export async function getPrompt(name: string, opts: { version?: number; label?: string } = {}) {
  const q = opts.version ? `?version=${opts.version}` : `?label=${enc(opts.label ?? "production")}`;
  return lf<LfPrompt>(`/api/public/v2/prompts/${enc(name)}${q}`, { timeoutMs: 4000 });
}

export async function createPromptVersion(name: string, prompt: string, commitMessage: string, labels: string[] = []) {
  return lf<LfPrompt>(`/api/public/v2/prompts`, {
    method: "POST",
    body: { type: "text", name, prompt, labels, commitMessage: commitMessage || null, config: {} },
  });
}

export async function setPromptLabels(name: string, version: number, labels: string[]) {
  return lf<LfPrompt>(`/api/public/v2/prompts/${enc(name)}/versions/${version}`, {
    method: "PATCH",
    body: { newLabels: labels },
  });
}

// ---------- tracing and scores ----------

export type GenerationRecord = {
  traceId: string;
  name: string;
  userId?: string;
  metadata?: Record<string, unknown>;
  tags?: string[];
  model: string;
  input: string;
  output: string;
  startTime: Date;
  endTime: Date;
  usage: { input: number; output: number; cacheRead: number; cacheWrite: number };
  promptName?: string;
  promptVersion?: number | null;
  level?: "DEFAULT" | "ERROR";
  statusMessage?: string;
};

/** Sends one trace with one generation. Best effort: failures are logged, never thrown. */
export async function recordGeneration(g: GenerationRecord) {
  if (!langfuseEnabled()) return;
  const now = new Date().toISOString();
  const usageDetails: Record<string, number> = { input: g.usage.input, output: g.usage.output };
  if (g.usage.cacheRead) usageDetails.cache_read_input_tokens = g.usage.cacheRead;
  if (g.usage.cacheWrite) usageDetails.cache_creation_input_tokens = g.usage.cacheWrite;
  try {
    await lf(`/api/public/ingestion`, {
      method: "POST",
      timeoutMs: 10000,
      body: {
        batch: [
          {
            id: crypto.randomUUID(),
            type: "trace-create",
            timestamp: now,
            body: {
              id: g.traceId,
              name: g.name,
              userId: g.userId,
              metadata: g.metadata,
              tags: g.tags,
              input: g.input,
              output: g.output,
              timestamp: g.startTime.toISOString(),
            },
          },
          {
            id: crypto.randomUUID(),
            type: "generation-create",
            timestamp: now,
            body: {
              id: crypto.randomUUID(),
              traceId: g.traceId,
              name: g.name,
              model: g.model,
              input: g.input,
              output: g.output,
              startTime: g.startTime.toISOString(),
              endTime: g.endTime.toISOString(),
              usageDetails,
              promptName: g.promptVersion ? g.promptName : undefined,
              promptVersion: g.promptVersion ?? undefined,
              metadata: g.metadata,
              level: g.level ?? "DEFAULT",
              statusMessage: g.statusMessage,
            },
          },
        ],
      },
    });
  } catch (e) {
    console.error("[langfuse] trace failed:", e instanceof Error ? e.message : e);
  }
}

export async function addScore(traceId: string, name: string, value: number, comment?: string) {
  if (!langfuseEnabled()) return;
  try {
    await lf(`/api/public/scores`, {
      method: "POST",
      body: { traceId, name, value, dataType: "NUMERIC", comment: comment || undefined },
    });
  } catch (e) {
    console.error("[langfuse] score failed:", e instanceof Error ? e.message : e);
  }
}

let projectId: string | null = null;
/** Link to a trace in the Langfuse app, or null when the project can't be found. */
export async function traceUrl(traceId: string) {
  if (!langfuseEnabled()) return null;
  if (!projectId) {
    try {
      const out = await lf<{ data: { id: string }[] }>(`/api/public/projects`, { timeoutMs: 4000 });
      projectId = out.data?.[0]?.id ?? null;
    } catch {
      return null;
    }
  }
  return projectId ? `${langfuseBase()}/project/${projectId}/traces/${traceId}` : null;
}

export async function projectHome() {
  await traceUrl("x");
  return projectId ? `${langfuseBase()}/project/${projectId}` : langfuseBase();
}

/** For /api/health: are the keys set, and does Langfuse accept them? Returns no secrets. */
export async function langfuseStatus(): Promise<string> {
  if (!langfuseEnabled()) return "not configured";
  try {
    const out = await lf<{ data: { id: string; name?: string }[] }>(`/api/public/projects`, { timeoutMs: 6000 });
    return out.data?.length ? `connected (${langfuseBase().replace("https://", "")})` : "keys accepted, but no project found";
  } catch (e) {
    return e instanceof Error ? e.message : "couldn't reach Langfuse";
  }
}
