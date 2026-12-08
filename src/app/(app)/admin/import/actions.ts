"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { importExport, parseExport, type ImportSummary } from "@/lib/import";

export type ImportState = { error?: string; summary?: ImportSummary } | undefined;

/** Imports the prototype export as the signed-in admin: row-level security allows admins to write courses. */
export async function importCourses(_: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose the study-lines-export.json file first." };
  if (file.size > 4 * 1024 * 1024) return { error: "That file is too large for a Study Lines export." };
  try {
    const summary = await importExport(await createClient(), parseExport(await file.text()));
    revalidatePath("/", "layout");
    return { summary };
  } catch (e) {
    return { error: `The import stopped. ${e instanceof Error ? e.message : ""}`.trim() };
  }
}
