@AGENTS.md

# Briefed

Learning portal: each course is a metro "line", each lesson a "station" with a test; a final exam completes the line. See README.md for setup and the roadmap.

## Stack and conventions

- Next.js 16 App Router with `cacheComponents` and `partialPrefetching`. Anything that reads cookies, the session or `params` must render inside `<Suspense>`: pages are a sync shell plus an async child component. Read the guides in `node_modules/next/dist/docs/` before using an API you haven't checked (proxy, `use cache`, Server Functions, `refresh`/`revalidatePath`).
- Supabase via `@supabase/ssr`. `src/lib/supabase/server.ts` acts as the signed-in user; `admin.ts` uses the secret key and bypasses RLS, so only call it after `requireAdmin()`.
- Authorization lives in the database (RLS and security-definer functions). `proxy.ts` only does optimistic redirects. Never trust a role from user metadata; read `profiles.role`.
- Quiz answers live only in `lesson_quizzes` and `exams` (admin-only). Employees get questions from `get_quiz()` and are graded by `submit_quiz()`.
- Styling is plain CSS in `src/app/globals.css`, ported from the prototype: Figtree, metro blue/red/green/amber, light and dark via `light-dark()`. Reuse its classes before adding new ones. Line colour is set per course with `lineStyle(color)`.
- User-facing copy: short, plain, encouraging; sentence case; no exclamation marks.

## Releases

Work on the `dev` branch, never on `main`. Push to `dev`, check the change on https://dev.briefedwork.com, then open a pull request from `dev` to `main` that says what is inside. Merge only when Jack says "deploy". New migrations also go into `supabase/setup.sql` (`npm run db:bundle`) and must be run on the dev database before the live one. See README → Releases.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm run import -- export.json`: import the prototype export

## Where things are

- Admin actions: `src/app/actions/courses.ts` (create, edit, publish, delete, lesson and exam saves, each logged through `src/lib/logs.ts`) and `src/app/actions/ai.ts` (Claude writing; prompts in `src/lib/prompts.ts`, API call in `src/lib/ai.ts`).
- Editors: `src/components/editor/`. Admin reads: `src/lib/admin-data.ts`. Shared normalisers: `src/lib/edit.ts`.
- Migrations: `supabase/migrations/` (run in order in the SQL editor; new projects need the grants file). Starter content: `supabase/seed/`.
- The original prototype is in `docs/prototype.html` for reference.
