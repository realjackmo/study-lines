import { connection } from "next/server";
import { PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";
import { langfuseStatus } from "@/lib/langfuse";
import { findAppKey } from "@/lib/console";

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
  // Admin key: list one API key name, which needs organization admin rights. Returns no data.
  const adminKey = process.env.ANTHROPIC_ADMIN_KEY;
  const claudeConsole = !adminKey
    ? "not configured"
    : await fetch("https://api.anthropic.com/v1/organizations/api_keys?limit=1", {
        headers: { "x-api-key": adminKey, "anthropic-version": "2023-06-01" },
        signal: timeout(),
      })
        .then((r) => (r.ok ? "connected" : r.status === 401 || r.status === 403 ? "admin key rejected" : `error ${r.status}`))
        .catch(() => "couldn't reach Anthropic");
  // Can usage be narrowed to Briefed's own API key?
  const appKey =
    claudeConsole === "connected"
      ? await findAppKey()
          .then((k) => (k ? (k.workspaceId ? "found (own workspace possible)" : "found (default workspace)") : "not found"))
          .catch(() => "couldn't check")
      : undefined;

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
      claudeConsole: appKey ? `${claudeConsole}; Briefed key ${appKey}` : claudeConsole,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
