import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonEditor } from "@/components/editor/lesson-editor";
import { requireAdmin } from "@/lib/auth";
import { getCourseAdmin } from "@/lib/admin-data";
import { EXAM_PASS, lineStyle } from "@/lib/types";

export default function EditExamPage({ params }: PageProps<"/courses/[id]/exam/edit">) {
  return (
    <Suspense fallback={<div className="load">Opening the editor…</div>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/courses/[id]/exam/edit">["params"] }) {
  const { id } = await params;
  await requireAdmin();
  const data = await getCourseAdmin(id);
  if (!data) notFound();
  return (
    <section className="wrap narrow lc" style={lineStyle(data.course.color)}>
      <Link className="back" href={`/courses/${id}/exam`}>
        ← Back to the exam
      </Link>
      <h1>{data.exam.length ? "Edit final exam" : "Prepare the final exam"}</h1>
      <p className="lead">
        {data.course.title}. Learners pass with {Math.round(EXAM_PASS * 100)}%. Aim for 8 to 12 questions that span every
        station.
      </p>
      <LessonEditor courseId={id} back={`/courses/${id}/exam`} quizOnly initialQuiz={data.exam} />
    </section>
  );
}
