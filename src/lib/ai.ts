import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { compile, PROMPTS, type PromptKey, type Vars } from "@/lib/prompts";
import { getPrompt, langfuseEnabled, recordGeneration } from "@/lib/langfuse";

// Calls Claude through the Anthropic Messages API. Writing is switched on by setting
// ANTHROPIC_API_KEY in Vercel; ANTHROPIC_MODEL optionally picks the model.
// Every call loads its prompt from Langfuse (falling back to the built-in copy), is logged in
// ai_calls for Dev → Usage and cost, and is traced to Langfuse when it is connected.

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;
export const aiModel = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export class AiError extends Error {}

// ---------- prompts ----------

type Loaded = { template: string; version: number | null; source: "langfuse" | "built-in" };
const promptCache = new Map<PromptKey, Loaded & { at: number }>();
const FRESH_MS = 60_000;

/** The live (production) version of a prompt, or a given version. Falls back to the built-in copy. */
export async function loadPrompt(key: PromptKey, version?: number): Promise<Loaded> {
  const def = PROMPTS[key];
  const builtIn: Loaded = { template: def.template, version: null, source: "built-in" };
  if (!langfuseEnabled()) return builtIn;
  if (version) {
    const p = await getPrompt(def.name, { version });
    return { template: p.prompt, version: p.version, source: "langfuse" };
  }
  const hit = promptCache.get(key);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit;
  try {
    const p = await getPrompt(def.name);
    const loaded: Loaded = { template: p.prompt, version: p.version, source: "langfuse" };
    promptCache.set(key, { ...loaded, at: Date.now() });
    return loaded;
  } catch (e) {
    // Not in Langfuse yet, or Langfuse is down: keep writing with the built-in copy (or the last good one).
    console.error(`[ai] prompt ${def.name}: using fallback,`, e instanceof Error ? e.message : e);
    const fallback = hit ?? { ...builtIn, at: 0 };
    promptCache.set(key, { ...fallback, at: Date.now() - FRESH_MS + 15_000 }); // retry in 15 s
    return fallback;
  }
}

export function forgetPrompt(key?: PromptKey) {
  if (key) promptCache.delete(key);
  else promptCache.clear();
}

// ---------- calls ----------

type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number };
type RunOpts = {
  key: PromptKey;
  vars: Vars;
  maxTokens?: number;
  userId?: string;
  course?: { id: string; title?: string; position?: number };
  /** Use this prompt version instead of the live one (Dev → Try on a lesson). */
  version?: number;
  tags?: string[];
};

export async function runClaude<T>(o: RunOpts): Promise<{ out: T; traceId: string; version: number | null }> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AiError("Claude writing isn’t switched on yet. Add ANTHROPIC_API_KEY in Vercel.");
  const prompt = await loadPrompt(o.key, o.version);
  const text = compile(prompt.template, o.vars);
  const model = aiModel();
  const traceId = crypto.randomUUID();
  const startTime = new Date();

  let reply = "";
  let usage: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  let failure: string | undefined;
  const log = () =>
    after(async () => {
      const endTime = new Date();
      try {
        await createAdminClient()
          .from("ai_calls")
          .insert({
            feature: o.key,
            model,
            prompt_name: PROMPTS[o.key].name,
            prompt_version: prompt.version,
            input_tokens: usage.input,
            output_tokens: usage.output,
            cache_read_tokens: usage.cacheRead,
            cache_write_tokens: usage.cacheWrite,
            ok: !failure,
            trace_id: langfuseEnabled() ? traceId : null,
            course_id: o.course?.id ?? null,
            position: o.course?.position ?? null,
          });
      } catch (e) {
        console.error("[ai] call log failed:", e instanceof Error ? e.message : e);
      }
      await recordGeneration({
        traceId,
        name: PROMPTS[o.key].name,
        userId: o.userId,
        tags: ["briefed", o.key, ...(o.tags ?? [])],
        metadata: { course_id: o.course?.id, course_title: o.course?.title, position: o.course?.position, source: prompt.source },
        model,
        input: text,
        output: reply,
        startTime,
        endTime,
        usage,
        promptName: PROMPTS[o.key].name,
        promptVersion: prompt.version,
        level: failure ? "ERROR" : "DEFAULT",
        statusMessage: failure,
      });
    });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: o.maxTokens ?? 8000, messages: [{ role: "user", content: text }] }),
  });
  if (!res.ok) {
    failure = `HTTP ${res.status}`;
    log();
    if (res.status === 401) throw new AiError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Vercel.");
    if (res.status === 429 || res.status === 529) throw new AiError("Claude is busy or a usage limit was reached. Try again in a minute.");
    throw new AiError(`Claude couldn’t answer (error ${res.status}). Try again.`);
  }
  const data = (await res.json()) as {
    content?: { type: string; text?: string }[];
    stop_reason?: string;
    usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
  };
  reply = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  usage = {
    input: data.usage?.input_tokens ?? 0,
    output: data.usage?.output_tokens ?? 0,
    cacheRead: data.usage?.cache_read_input_tokens ?? 0,
    cacheWrite: data.usage?.cache_creation_input_tokens ?? 0,
  };
  if (data.stop_reason === "max_tokens") failure = "cut off at max_tokens";
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  let out: T | undefined;
  if (!failure && start >= 0 && end > start) {
    try {
      out = JSON.parse(reply.slice(start, end + 1)) as T;
    } catch {
      failure = "reply was not valid JSON";
    }
  } else if (!failure) failure = "reply had no JSON object";
  log();
  if (data.stop_reason === "max_tokens") throw new AiError("Claude’s answer was cut off. Try again.");
  if (out === undefined) throw new AiError("Claude’s reply came back in an unreadable shape. Try again.");
  return { out, traceId, version: prompt.version };
}
