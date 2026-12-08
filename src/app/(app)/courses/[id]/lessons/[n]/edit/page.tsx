import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonEditor } from "@/components/editor/lesson-editor";
import { requireAdmin } from "@/lib/auth";
import { getCourseAdmin } from "@/lib/admin-data";
import { lineStyle } from "@/lib/types";

export default function EditLessonPage({ params }: PageProps<"/courses/[id]/lessons/[n]/edit">) {
  return (
    <Suspense fallback={<div className="load">Opening the editor…</div>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/courses/[id]/lessons/[n]/edit">["params"] }) {
  const { id, n } = await params;
  const i = Number(n) - 1;
  if (!Number.isInteger(i) || i < 0) notFound();
  await requireAdmin();
  const data = await getCourseAdmin(id);
  const L = data?.lessons[i];
  if (!data || !L) notFound();
  const content = L.content;
  const back = `/courses/${id}/lessons/${i + 1}`;
  return (
    <section className="wrap narrow lc" style={lineStyle(data.course.color)}>
      <Link className="back" href={back}>
        ← Back to the lesson
      </Link>
      <h1>{content ? `Edit lesson ${i + 1}` : `Write lesson ${i + 1}`}</h1>
      <p className="lead">{data.course.title}</p>
      {!content && (
        <p className="mute">
          This lesson hasn’t been written yet. Add blocks of content and at least one test question, then save. Writing
          lessons with Claude arrives once an Anthropic API key is added.
        </p>
      )}
      <LessonEditor
        courseId={id}
        position={i}
        back={back}
        initial={{
          title: L.title,
          goal: L.goal,
          minutes: L.minutes,
          resources: L.resources,
          body: content?.body ?? [{ t: "p", text: "" }],
          extra: content?.extra ?? { title: "", why: "", text: "", points: [] },
          further: content?.further ?? [],
          sources: content?.sources ?? [],
          quiz: L.quiz,
        }}
      />
    </section>
  );
}
