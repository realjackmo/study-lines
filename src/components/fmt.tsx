import { Fragment } from "react";

/** Inline text: **bold**, `code` and line breaks, as lesson authors and Claude write them. */
export function Fmt({ text }: { text: string }) {
  const parts = String(text ?? "").split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\n)/);
  return (
    <>
      {parts.map((s, i) => {
        if (!s) return null;
        if (s === "\n") return <br key={i} />;
        if (s.length > 2 && s.startsWith("`") && s.endsWith("`")) return <code key={i}>{s.slice(1, -1)}</code>;
        if (s.length > 4 && s.startsWith("**") && s.endsWith("**")) return <strong key={i}>{s.slice(2, -2)}</strong>;
        return <Fragment key={i}>{s}</Fragment>;
      })}
    </>
  );
}

/** Paragraphs separated by blank lines. */
export function Paras({ text }: { text?: string }) {
  return (
    <>
      {String(text ?? "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i}>
            <Fmt text={p} />
          </p>
        ))}
    </>
  );
}
