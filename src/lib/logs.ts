import "server-only";
import { createClient } from "@/lib/supabase/server";

// Course change log: who changed what, when. Ported from the prototype's addLog() and diff helpers.

export const ACTIONS: Record<string, string> = {
  created: "Created",
  edited: "Edited",
  written: "Written by Claude",
  rewritten: "Rewritten by Claude",
  published: "Published",
  unpublished: "Unpublished",
  deleted: "Deleted",
  resources: "Resources changed",
  imported: "Imported",
};

export async function addLog(
  actor: string,
  courseId: string,
  courseTitle: string,
  action: keyof typeof ACTIONS,
  target: string,
  changes: string[] = [],
) {
  const supabase = await createClient();
  const { error } = await supabase.from("course_logs").insert({
    course_id: courseId,
    course_title: courseTitle.slice(0, 200),
    actor,
    action,
    target: target.slice(0, 200),
    changes: changes.filter(Boolean).map((c) => c.slice(0, 300)).slice(0, 25),
  });
  if (error) console.error("[logs] couldn't record a change:", error.message);
}

// ----- diff helpers -----
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const q2 = (s: string) => `“${String(s).slice(0, 80)}”`;

/** Counts items changed, added, removed and whether the order changed, by comparing serialised items. */
export function setDiff<T>(a: T[], b: T[], key: (x: T) => string = (x) => JSON.stringify(x)) {
  const ka = a.map(key);
  const kb = b.map(key);
  const cnt = (x: string[]) => x.reduce<Record<string, number>>((m, k) => ((m[k] = (m[k] || 0) + 1), m), {});
  const ca = cnt(ka);
  const cb = cnt(kb);
  let rem = 0;
  let add = 0;
  for (const k in ca) rem += Math.max(0, ca[k] - (cb[k] || 0));
  for (const k in cb) add += Math.max(0, cb[k] - (ca[k] || 0));
  const ch = Math.min(rem, add);
  return { ch, add: add - ch, rem: rem - ch, reorder: !rem && !add && ka.join("\u0001") !== kb.join("\u0001") };
}

export function diffLine(label: string, d: ReturnType<typeof setDiff>, noun: string) {
  const p: string[] = [];
  if (d.ch) p.push(`${plural(d.ch, noun)} rewritten`);
  if (d.add) p.push(`${plural(d.add, noun)} added`);
  if (d.rem) p.push(`${plural(d.rem, noun)} deleted`);
  if (d.reorder) p.push(`${noun}s reordered`);
  return p.length ? `${label}: ${p.join(", ")}` : "";
}

type Res = { title: string; url: string; note?: string };
export function resourceDiff(a: Res[], b: Res[], where: string) {
  const k = (r: Res) => `${r.title}|${r.url}`;
  const ka = new Set(a.map(k));
  const kb = new Set(b.map(k));
  const out: string[] = [];
  for (const r of b) if (!ka.has(k(r))) out.push(`Added resource ${q2(r.title || r.url)}${where}`);
  for (const r of a) if (!kb.has(k(r))) out.push(`Deleted resource ${q2(r.title || r.url)}${where}`);
  return out;
}

export function textChange(label: string, a: string, b: string, quote = false) {
  if (a === b) return "";
  return quote ? `${label}: ${q2(a)} → ${q2(b)}` : `${label} rewritten`;
}
