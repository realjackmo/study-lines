import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { CourseCard } from "@/components/line";
import { requireMe } from "@/lib/auth";
import { ensureStarterCourses, getLibrary } from "@/lib/data";
import { passedCount } from "@/lib/progress";

export const metadata: Metadata = { title: "Courses · Briefed" };

export default function CoursesPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening your library…</div>}>
        <Library />
      </Suspense>
    </section>
  );
}

async function Library() {
  const me = await requireMe();
  const admin = me.role === "admin";
  await ensureStarterCourses(me);
  const items = await getLibrary(me.id);
  const total = items.reduce((n, x) => n + x.lessons.length, 0);
  const passed = items.reduce((n, x) => n + passedCount(x.lessons.length, x.progress), 0);
  return (
    <>
      <div className="lib-h">
        <div>
          <h1>{admin ? "All courses" : "Your courses"}</h1>
          <p>
            {admin
              ? "Short courses that give your whole team one way of working. Drafts stay with admins until you publish them."
              : "Short courses that give your whole team one way of working. Pass each lesson’s test to unlock the next."}
          </p>
        </div>
        {items.length > 0 && (
          <div className="stats">
            <div>
              <b>{items.length}</b>
              <span>courses</span>
            </div>
            <div>
              <b>
                {passed}/{total}
              </b>
              <span>stations you passed</span>
            </div>
          </div>
        )}
      </div>
      {!admin && <p className="mute sm">Your test results are visible to course admins.</p>}
      <div className="grid">
        {items.map((x) => (
          <CourseCard key={x.course.id} item={x} admin={admin} />
        ))}
        {!items.length && (
          <div className="empty">
            <p>
              <b>No courses yet.</b>{" "}
              {admin ? (
                <>
                  <Link href="/admin/courses/new">Create your first course</Link>. It takes about 10 minutes.
                </>
              ) : (
                "Your admin hasn’t published any courses. Check back soon."
              )}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
