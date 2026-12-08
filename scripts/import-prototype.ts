/**
 * Command-line import of the prototype export (the admin Import page in the app does the same).
 *
 *   npm run import -- path/to/study-lines-export.json
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (read from .env.local if present).
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { importExport, parseExport } from "../src/lib/import";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: rely on the environment
}

const file = process.argv[2];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!file || !url || !key) {
  console.error(
    !file
      ? "Usage: npm run import -- path/to/study-lines-export.json"
      : "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (for example in .env.local).",
  );
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

importExport(db, parseExport(readFileSync(file, "utf8")))
  .then((s) => {
    for (const l of s.lines) console.log(`✓ ${l}`);
    console.log(`\nImported ${s.courses} courses, ${s.stations} stations (${s.written} written), ${s.tests} station tests, ${s.exams} final exams.`);
  })
  .catch((e) => {
    console.error(`Import stopped: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  });
