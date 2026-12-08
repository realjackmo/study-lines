import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Quiz } from "@/components/quiz";
import { requireMe } from "@/lib/auth";
import { getCourse, getQuiz } from "@/lib/data";
import { passedCount } from "@/lib/progress";
import { EXAM_PASS, lineStyle } from "@/lib/types";

export default function ExamPage({ params }: PageProps<"/courses/[id]/exam">) {
  return (
    <Suspense fallback={<div className="load">Opening the exam…</div>}>
      <Exam params={params} />
    </Suspense>
  );
}

async function Exam({ params }: { params: PageProps<"/courses/[id]/exam">["params"] }) {
  const { id } = await params;
  const me = await requireMe();
  const admin = me.role === "admin";
  const data = await getCourse(id, me.id);
  if (!data) notFound();
  const { course: c, lessons, progress: p } = data;
  const n = lessons.length;
  const d = passedCount(n, p);
  const back = (
    <Link className="back" href={`/courses/${c.id}`}>
      ← {c.title}
    </Link>
  );

  if (d < n && !admin) {
    return (
      <section className="wrap rd lc" style={lineStyle(c.color)}>
        {back}
        <div className="empty" style={{ marginTop: 20 }}>
          <p>
            <b>The final exam is locked.</b> Pass all {n} station tests to unlock it. You’ve passed {d} so far.
          </p>
          <Link className="btn c" href={`/courses/${c.id}`}>
            Back to the line
          </Link>
        </div>
      </section>
    );
  }

  const quiz = await getQuiz(c.id, null);
  const need = quiz ? Math.ceil(quiz.length * EXAM_PASS) : 0;
  return (
    <article className="wrap rd lc" style={lineStyle(c.color)}>
      {back}
      <div className="eyebrow">
        <span className="pill">Terminus</span>
      </div>
      <h1>Final exam</h1>
      <p className="lead">
        Questions from every station of {c.title}. Pass with {Math.round(EXAM_PASS * 100)}% to complete the line.
      </p>
      {admin && (
        <div className="atools">
          <Link className="btn gh" href={`/courses/${c.id}/exam/edit`}>
            {quiz ? "Edit questions" : "Prepare the exam"}
          </Link>
        </div>
      )}
      <div className="lb">
        {quiz ? (
          <>
            <p className="mute">
              {quiz.length} questions. Get {need} right to pass.
            </p>
            <Quiz
              courseId={c.id}
              position={null}
              questions={quiz}
              passMark={EXAM_PASS}
              passedMsg={`Line complete. You passed every station of ${c.title}.`}
              passedBeforeMsg="Below the pass mark this time, but you already completed this line."
              failMsg="You need {need} correct to pass. Revisit the stations and try again."
              next={{ href: "/", label: "Back to your dashboard" }}
            />
          </>
        ) : (
          <div className="empty">
            <p>
              <b>The final exam isn’t ready yet.</b>{" "}
              {admin ? "Use “Prepare the exam” above to write its questions." : "Your course admin is still preparing it."}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
