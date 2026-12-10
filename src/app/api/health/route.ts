import { connection } from "next/server";
import { PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";
import { langfuseStatus } from "@/lib/langfuse";

/**
 * Connection check for whoever runs the app: is Supabase reachable, is Claude writing configured,
 * is the key accepted and is the chosen model available. Returns no secrets.
 */
export async function GET() {
  await connection(); // always check live, never prerender
  const timeout = () => AbortSignal.timeout(8000);

  const supabase = await fetch(`${PUBLIC_SUPABASE_URL}/auth/v1/health`, {
    headers: { apikey: PUBLIC_SUPABASE_KEY },
    signal: timeout(),
  })
    .then((r) => r.ok)
    .catch(() => false);

  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  let keyAccepted: boolean | null = null;
  let modelAvailable: boolean | null = null;
  if (key) {
    const headers = { "x-api-key": key, "anthropic-version": "2023-06-01" };
    // Listing models is free and checks the key without using any credit.
    const r = await fetch(`https://api.anthropic.com/v1/models/${encodeURIComponent(model)}`, { headers, signal: timeout() }).catch(
      () => null,
    );
    if (r) {
      keyAccepted = r.status !== 401 && r.status !== 403;
      modelAvailable = r.ok;
    }
  }

  const langfuse = await langfuseStatus();

  return Response.json(
    {
      ok: supabase && (!key || (keyAccepted === true && modelAvailable === true)),
      supabase: supabase ? "reachable" : "unreachable",
      claude: !key
        ? "not configured: add ANTHROPIC_API_KEY in Vercel"
        : keyAccepted === null
          ? "couldn't reach Anthropic"
          : !keyAccepted
            ? "key rejected"
            : modelAvailable
              ? `ready (${model})`
              : `key accepted, but model ${model} isn't available to it`,
      langfuse,
      claudeConsole: process.env.ANTHROPIC_ADMIN_KEY ? "admin key set" : "not configured",
    },
    { headers: { "cache-control": "no-store" } },
  );
}
