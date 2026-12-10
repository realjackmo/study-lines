import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { DevNav, Dot } from "@/components/dev/dev-nav";
import { CopyBuiltIns, PromptEditor, type VersionRow } from "@/components/dev/prompt-editor";
import { requireDeveloper } from "@/lib/dev";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPrompt, langfuseEnabled, listPrompts, projectHome, type LfPromptMeta } from "@/lib/langfuse";
import { PROMPT_KEYS, PROMPTS, variablesIn, type PromptKey } from "@/lib/prompts";

export const metadata: Metadata = { title: "Prompts · Dev · Briefed" };
export const maxDuration = 300;

export default function PromptsPage({ searchParams }: PageProps<"/admin/dev/prompts">) {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening prompts…</div>}>
        <Prompts searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Prompts({ searchParams }: { searchParams: PageProps<"/admin/dev/prompts">["searchParams"] }) {
  await requireDeveloper();
  const sp = await searchParams;
  const key: PromptKey = PROMPT_KEYS.includes(sp.p as PromptKey) ? (sp.p as PromptKey) : "lesson";
  const def = PROMPTS[key];
  const on = langfuseEnabled();

  let metas: LfPromptMeta[] = [];
  let error = "";
  if (on) {
    try {
      metas = await listPrompts();
    } catch (e) {
      error = e instanceof Error ? e.message : "Langfuse couldn’t be reached.";
    }
  }
  const metaOf = (k: PromptKey) => metas.find((m) => m.name === PROMPTS[k].name);
  const meta = metaOf(key);

  // Details of the latest versions (newest first).
  const numbers = [...(meta?.versions ?? [])].sort((a, b) => b - a).slice(0, 8);
  const details = (
    await Promise.all(numbers.map((v) => getPrompt(def.name, { version: v }).catch(() => null)))
  ).filter((d) => d !== null);
  const live = details.find((d) => d.labels.includes("production"))?.version ?? null;
  const wanted = Number(sp.v);
  const selected = details.find((d) => d.version === wanted) ?? details.find((d) => d.version === live) ?? details[0] ?? null;

  const db = createAdminClient();
  const avg = new Map<number, number>();
  let tryLessons: { courseId: string; position: number; label: string }[] = [];
  if (key === "lesson") {
    const [{ data: grades }, { data: lessons }, { data: courses }] = await Promise.all([
      db.from("lesson_grades").select("writer_version, accuracy, clarity, test_quality").not("writer_version", "is", null),
      db.from("course_lessons").select("course_id, position, title").order("position"),
      db.from("courses").select("id, title").order("title"),
    ]);
    const sums = new Map<number, [number, number]>();
    for (const g of grades ?? []) {
      const s = sums.get(g.writer_version) ?? [0, 0];
      s[0] += (g.accuracy + g.clarity + g.test_quality) / 3;
      s[1] += 1;
      sums.set(g.writer_version, s);
    }
    for (const [v, [t, n]] of sums) avg.set(v, t / n);
    const titles = new Map((courses ?? []).map((c) => [c.id, c.title]));
    tryLessons = (lessons ?? [])
      .filter((l) => titles.has(l.course_id))
      .map((l) => ({ courseId: l.course_id, position: l.position, label: `${titles.get(l.course_id)} · ${l.position + 1}. ${l.title}` }));
  }

  const rows: VersionRow[] = details.map((d) => ({
    version: d.version,
    live: d.labels.includes("production"),
    message: d.commitMessage ?? "",
    createdAt: d.createdAt ?? "",
    avg: avg.get(d.version) ?? null,
  }));
  const missing = PROMPT_KEYS.filter((k) => !metaOf(k));
  const home = on && !error ? await projectHome() : null;

  return (
    <>
      <AdminHeader on="dev" />
      <DevNav
        on="prompts"
        status={
          on ? (
            error ? (
              <>
                <Dot ok={false} /> Langfuse: {error}
              </>
            ) : (
              <>
                <Dot ok /> Langfuse connected{home && <> · <a href={`${home}/prompts`} target="_blank" rel="noreferrer">Open Langfuse</a></>}
              </>
            )
          ) : (
            <>
              <Dot ok={false} /> Langfuse not connected: add LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY in Vercel
            </>
          )
        }
      />

      {on && !error && missing.length > 0 && (
        <div className="dev-note">
          <p>
            {missing.length === PROMPT_KEYS.length
              ? "None of Briefed’s prompts are in Langfuse yet."
              : `${missing.length} of Briefed’s prompts aren’t in Langfuse yet.`}{" "}
            Copy the built-in versions to start versioning them there. Until then Briefed uses the built-in copies.
          </p>
          <CopyBuiltIns />
        </div>
      )}

      <div className="dev-grid">
        <div className="dev-list">
          <div className="dev-eyebrow">Prompts in Briefed</div>
          {PROMPT_KEYS.map((k) => {
            const m = metaOf(k);
            return (
              <Link key={k} href={`/admin/dev/prompts?p=${k}`} className={k === key ? "on" : ""} aria-current={k === key ? "true" : undefined}>
                <b>{PROMPTS[k].title}</b>
                <span>
                  {PROMPTS[k].name} · {m ? `${m.versions.length} version${m.versions.length === 1 ? "" : "s"} in Langfuse` : "built-in copy"}
                </span>
              </Link>
            );
          })}
          <p className="mute sm">If Langfuse can’t be reached, Briefed uses the copy built into the app, so writing never stops.</p>
        </div>

        <PromptEditor
          key={`${key}-${selected?.version ?? "builtin"}`}
          promptKey={key}
          title={def.title}
          about={def.about}
          name={def.name}
          connected={on && !error}
          inLangfuse={!!meta}
          selected={selected?.version ?? null}
          live={live}
          text={selected?.prompt ?? def.template}
          expected={variablesIn(def.template)}
          versions={rows}
          tryLessons={tryLessons}
        />
      </div>
    </>
  );
}
