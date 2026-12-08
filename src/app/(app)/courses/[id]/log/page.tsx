import Link from "next/link";
import { Suspense } from "react";
import { LogList } from "@/components/admin-bits";
import { requireAdmin } from "@/lib/auth";
import { getLogs } from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { lineStyle } from "@/lib/types";

export default function CourseLogPage({ params }: PageProps<"/courses/[id]/log">) {
  return (
    <Suspense fallback={<div className="load">Opening the change log…</div>}>
      <Log params={params} />
    </Suspense>
  );
}

async function Log({ params }: { params: PageProps<"/courses/[id]/log">["params"] }) {
  const { id } = await params;
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: c }, entries] = await Promise.all([
    supabase.from("courses").select("title, color").eq("id", id).maybeSingle(),
    getLogs(id, 300),
  ]);
  const title = c?.title ?? entries[0]?.course_title ?? "Deleted course";
  return (
    <section className="wrap crs lc" style={lineStyle(c?.color ?? 0)}>
      <Link className="back" href={c ? `/courses/${id}` : "/admin/activity"}>
        ← {c ? title : "Activity"}
      </Link>
      <h1 style={{ fontSize: "clamp(30px,5vw,44px)", margin: "14px 0 8px" }}>Change log</h1>
      <p className="lead">
        <b>{title}</b>. Every addition, deletion, rewrite and publish, with who did it and when.
      </p>
      <LogList entries={entries} />
    </section>
  );
}
