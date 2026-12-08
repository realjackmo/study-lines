import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminHeader } from "@/components/admin-header";
import { LogList } from "@/components/admin-bits";
import { requireAdmin } from "@/lib/auth";
import { getLogs, getTeamData } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Activity · Study Lines" };

export default function ActivityPage() {
  return (
    <section className="wrap lib">
      <Suspense fallback={<div className="load">Opening recent changes…</div>}>
        <Activity />
      </Suspense>
    </section>
  );
}

async function Activity() {
  await requireAdmin();
  const [entries, { courses }] = await Promise.all([getLogs(undefined, 150), getTeamData()]);
  return (
    <>
      <AdminHeader on="activity" />
      <p className="mute sm">
        The latest {entries.length} changes across all courses. Open a course’s change log for its full history.
      </p>
      <LogList entries={entries} showCourse liveIds={new Set(courses.map((c) => c.id))} />
    </>
  );
}
