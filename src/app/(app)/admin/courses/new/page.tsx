import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { CourseForm } from "@/components/editor/course-form";
import { requireAdmin } from "@/lib/auth";
import { lineStyle } from "@/lib/types";

export const metadata: Metadata = { title: "New course · Study Lines" };

export default function NewCoursePage() {
  return (
    <section className="wrap narrow lc" style={lineStyle(0)}>
      <Link className="back" href="/admin">
        ← Admin
      </Link>
      <h1>New course</h1>
      <p className="lead">
        Name the course, add the resources your team trusts, and list the stations. It stays a draft until you
        publish it. Open each lesson afterwards to write its text and test.
      </p>
      <Suspense fallback={<p className="mute">Loading…</p>}>
        <Form />
      </Suspense>
    </section>
  );
}

async function Form() {
  await requireAdmin();
  return (
    <CourseForm
      initial={{
        title: "",
        summary: "",
        topic: "",
        level: "Beginner",
        color: 0,
        resources: [],
        lessons: [{ title: "", goal: "", minutes: 8, resources: [] }],
      }}
    />
  );
}
