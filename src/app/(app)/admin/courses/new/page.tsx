import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { NewCourse } from "@/components/editor/new-course";
import { aiEnabled } from "@/lib/ai";
import { requireAdmin } from "@/lib/auth";
import { lineStyle } from "@/lib/types";

export const metadata: Metadata = { title: "New course · Study Lines" };
// Claude writing runs in Server Actions on this page and can take up to a couple of minutes.
export const maxDuration = 300;


export default function NewCoursePage() {
  return (
    <section className="wrap narrow lc" style={lineStyle(0)}>
      <Link className="back" href="/admin">
        ← Admin
      </Link>
      <h1>New course</h1>
      <p className="lead">
        Let Claude plan the stations, or list them yourself. The course stays a draft until you publish it. Open each
        lesson afterwards to write its text and test.
      </p>
      <Suspense fallback={<p className="mute">Loading…</p>}>
        <Form />
      </Suspense>
    </section>
  );
}

async function Form() {
  await requireAdmin();
  return <NewCourse ai={aiEnabled()} />;
}
