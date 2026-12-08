import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import courses · Study Lines" };

export default function ImportPage() {
  return (
    <section className="wrap rd">
      <h1>Import courses</h1>
      <p className="lead">Bring courses, lessons, station tests and exams over from the prototype.</p>
      <ol>
        <li>
          In the prototype, open <b>Admin → Courses</b> and click <b>Export for the new app</b>.
        </li>
        <li>Choose the saved <code>study-lines-export.json</code> file below and click Import.</li>
      </ol>
      <p className="mute sm">
        Importing again updates the same courses rather than duplicating them. Learner progress isn’t imported.
      </p>
      <Suspense fallback={<p className="mute">Loading…</p>}>
        <Gate />
      </Suspense>
    </section>
  );
}

async function Gate() {
  await requireAdmin();
  return <ImportForm />;
}
