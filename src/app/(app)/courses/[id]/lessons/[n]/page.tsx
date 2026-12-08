import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonBody } from "@/components/lesson-body";
import { Quiz } from "@/components/quiz";
import { ClaudeButton } from "@/components/claude-buttons";
import { aiEnabled } from "@/lib/ai";
import { requireMe } from "@/lib/auth";
import { getCourse, getLessonContent, getQuiz } from "@/lib/data";
import { isUnlocked } from "@/lib/progress";
import { PASS, lineStyle } from "@/lib/types";

// Claude writing runs in Server Actions on this page and can take up to a couple of minutes.
export const maxDuration = 300;

export default function LessonPage({ params }: PageProps<"/courses/[id]/lessons/[n]">) {
  return (
    <Suspense fallback={<div className="load">Opening the lesson…</div>}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: PageProps<"/courses/[id]/lessons/[n]">["params"] }) {
  const { id, n: num } = await params;
  const i = Number(num) - 1; // URLs count stations from 1
  if (!Number.isInteger(i) || i < 0) notFound();
  const me = await requireMe();
  const admin = me.role === "admin";
  const data = await getCourse(id, me.id);
  if (!data || i >= data.lessons.length) notFound();
  const { course: c, lessons, progress: p } = data;
  const L = lessons[i];
  const total = lessons.length;

  if (!isUnlocked(i, p, admin)) {
    return (
      <section className="wrap rd lc" style={lineStyle(c.color)}>
        <Link className="back" href={`/courses/${c.id}`}>
          ← {c.title}
        </Link>
        <div className="empty" style={{ marginTop: 20 }}>
          <p>
            <b>This station is locked.</b> Pass the test for lesson {i} to unlock it.
          </p>
          <Link className="btn c" href={`/courses/${c.id}/lessons/${i}`}>
            Go to lesson {i}
          </Link>
        </div>
      </section>
    );
  }

  const [lesson, quiz] = await Promise.all([getLessonContent(c.id, i), getQuiz(c.id, i)]);
  const content = lesson?.content;
  const need = quiz ? Math.ceil(quiz.length * PASS) : 0;
  const last = i + 1 >= total;

  return (
    <article className="wrap rd lc" style={lineStyle(c.color)}>
      <Link className="back" href={`/courses/${c.id}`}>
        ← {c.title}
      </Link>
      <div className="eyebrow">
        <span className="pill">
          Station {i + 1} of {total}
        </span>
        <span className="mute">{L.minutes} min read</span>
        {admin && c.status === "draft" && <span className="sp draft">Draft course</span>}
      </div>
      <h1>{L.title}</h1>
      <p className="lead">{L.goal}</p>
      {admin && (
        <div className="atools">
          <Link className="btn gh" href={`/courses/${c.id}/lessons/${i + 1}/edit`}>
            {content ? "Edit text and test" : "Write this lesson"}
          </Link>
          <Link className="btn gh" href={`/courses/${c.id}/edit`}>
            Lesson resources
          </Link>
          <ClaudeButton
            kind="lesson"
            id={c.id}
            position={i}
            label={content ? "Rewrite with Claude" : "Write with Claude"}
            busy="Claude is writing the lesson…"
            enabled={aiEnabled()}
            primary={!content}
          />
          {content && (
            <ClaudeButton kind="further" id={c.id} position={i} label="Suggest resources" busy="Claude is picking resources…" enabled={aiEnabled()} />
          )}
        </div>
      )}
      <div className="lb">
        {content ? (
          <>
            <LessonBody content={content} team={L.resources} edited={!!lesson?.edited} admin={admin} />
            <section className="test">
              <h2>Station test</h2>
              {quiz ? (
                <>
                  <p className="mute">
                    {quiz.length} questions. Get {need} right to unlock {last ? "the final exam" : "the next station"}.
                  </p>
                  <Quiz
                    courseId={c.id}
                    position={i}
                    questions={quiz}
                    passMark={PASS}
                    passedMsg={last ? "Passed. The final exam is open." : "Passed. The next station is open."}
                    passedBeforeMsg="Not this time, but you passed this station before."
                    failMsg="You need {need} correct to pass. Review the lesson and try again."
                    next={
                      last
                        ? { href: `/courses/${c.id}/exam`, label: "Go to the final exam" }
                        : { href: `/courses/${c.id}/lessons/${i + 2}`, label: `Next station: lesson ${i + 2}` }
                    }
                    nextAlways={admin}
                  />
                </>
              ) : (
                <p className="mute">The test for this station isn’t ready yet.</p>
              )}
            </section>
          </>
        ) : (
          <div className="empty">
            <p>
              <b>This lesson isn’t ready yet.</b>{" "}
              {admin ? (
                <>
                  Write it yourself with <Link href={`/courses/${c.id}/lessons/${i + 1}/edit`}>the lesson editor</Link>.
                  Writing with Claude starts working once an Anthropic API key is added.
                </>
              ) : (
                "Your course admin is still preparing it. Check back soon."
              )}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
