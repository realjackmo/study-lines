import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireDeveloper } from "@/lib/dev";

export default function DevPage() {
  return (
    <Suspense fallback={<div className="load">Opening…</div>}>
      <Go />
    </Suspense>
  );
}

async function Go(): Promise<null> {
  await requireDeveloper();
  redirect("/admin/dev/prompts");
}
