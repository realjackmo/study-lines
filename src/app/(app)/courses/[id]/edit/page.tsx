import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseForm } from "@/components/editor/course-form";
import { requireAdmin } from "@/lib/auth";
import { getCourseAdmin } from "@/lib/admin-data";
import { lineStyle } from "@/lib/types";

export default function EditCoursePage({ params }: PageProps<"/courses/[id]/edit">) {
  return (
    <Suspense fallback={<div className="load">Opening the editor…</div>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/courses/[id]/edit">["params"] }) {
  const { id } = await params;
  await requireAdmin();
  const data = await getCourseAdmin(id);
  if (!data) notFound();
  const { course: c, lessons } = data;
  return (
    <section className="wrap narrow lc" style={lineStyle(c.color)}>
      <Link className="back" href={`/courses/${id}`}>
        ← Back to the course
      </Link>
      <h1>Edit course</h1>
      <CourseForm
        id={id}
        initial={{
          title: c.title,
          summary: c.summary,
          topic: c.topic,
          level: c.level,
          color: c.color,
          resources: c.resources,
          lessons: lessons.map((l) => ({ title: l.title, goal: l.goal, minutes: l.minutes, resources: l.resources })),
        }}
      />
    </section>
  );
}
