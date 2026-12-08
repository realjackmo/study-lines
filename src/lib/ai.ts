import "server-only";

// Calls Claude through the Anthropic Messages API. Writing is switched on by setting
// ANTHROPIC_API_KEY in Vercel; ANTHROPIC_MODEL optionally picks the model.

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export class AiError extends Error {}

export async function askClaudeJson<T>(prompt: string, maxTokens = 8000): Promise<T> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AiError("Claude writing isn’t switched on yet. Add ANTHROPIC_API_KEY in Vercel.");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new AiError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Vercel.");
    if (res.status === 429 || res.status === 529) throw new AiError("Claude is busy or a usage limit was reached. Try again in a minute.");
    throw new AiError(`Claude couldn’t answer (error ${res.status}). Try again.`);
  }
  const data = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
  const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  if (data.stop_reason === "max_tokens") throw new AiError("Claude’s answer was cut off. Try again.");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError("Claude’s reply came back in an unreadable shape. Try again.");
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    throw new AiError("Claude’s reply came back in an unreadable shape. Try again.");
  }
}
