@AGENTS.md

# Study Lines

Learning portal: each course is a metro "line", each lesson a "station" with a test; a final exam completes the line. See README.md for setup and the roadmap.

## Stack and conventions

- Next.js 16 App Router with `cacheComponents` and `partialPrefetching`. Anything that reads cookies, the session or `params` must render inside `<Suspense>`: pages are a sync shell plus an async child component. Read the guides in `node_modules/next/dist/docs/` before using an API you haven't checked (proxy, `use cache`, Server Functions, `refresh`/`revalidatePath`).
- Supabase via `@supabase/ssr`. `src/lib/supabase/server.ts` acts as the signed-in user; `admin.ts` uses the secret key and bypasses RLS, so only call it after `requireAdmin()`.
- Authorization lives in the database (RLS and security-definer functions). `proxy.ts` only does optimistic redirects. Never trust a role from user metadata; read `profiles.role`.
- Quiz answers live only in `lesson_quizzes` and `exams` (admin-only). Employees get questions from `get_quiz()` and are graded by `submit_quiz()`.
- Styling is plain CSS in `src/app/globals.css`, ported from the prototype: Figtree, metro blue/red/green/amber, light and dark via `light-dark()`. Reuse its classes before adding new ones. Line colour is set per course with `lineStyle(color)`.
- User-facing copy: short, plain, encouraging; sentence case; no exclamation marks.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm run import -- export.json`: import the prototype export

## Phase 2 (next)

Course/lesson editor, Claude-written lessons and exams (port prompts and the editor from `docs/prototype.html`: `outlinePrompt`, `lessonPrompt`, `furtherPrompt`, `examPrompt`), change logs in `course_logs`, per-person statistics, team progress.
