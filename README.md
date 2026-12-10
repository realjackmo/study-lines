# Briefed

Short time. Long game. A learning portal for the team (formerly Shortline and Study Lines). Every course is a metro line and every lesson a station: read the lesson, pass its test to unlock the next station, then pass the final exam to complete the line.

Built with **Next.js 16** (App Router, Cache Components), **Supabase** (Auth, Postgres, row-level security) and **Vercel**. It replaces the prototype that ran as a Claude artifact.

## What it does

- **Sign-in and accounts.** Email and password sign-in and password reset. Admins invite people with a one-time link, or by email once SMTP is set up. They can also make password links and choose who is an admin.
- **Learning.**
  - A personal dashboard, the course library and the metro-line course page.
  - Lessons with diagrams, Go deeper, Take it further and sources.
  - Station tests (75% to pass) and a final exam (80%). Tests are graded in the database, so answers never reach an employee's browser, and locked stations are enforced on the server.
- **Authoring.** Admins can:
  - create courses, by hand or with Claude planning the stations;
  - edit details, line colour, resources and stations;
  - publish, unpublish and delete courses;
  - edit lessons (blocks, diagrams with live preview, Go deeper, Take it further, references, test) and the final exam;
  - write or rewrite lessons and exams with Claude, and have Claude suggest resources.
- **Change logs.** Every create, edit, rewrite, publish and delete is recorded per course, with who and when. A combined Activity feed covers all courses.
- **People and progress.**
  - A People list with search and a department filter.
  - A page per person, with stats and lesson results.
  - A team progress table of everyone against every course.
- **Starter content.** The prototype's two courses are in `supabase/seed/` and load automatically when an admin first opens an empty library. An admin **Import** page and `npm run import` cover later prototype exports.

**Claude writing** needs `ANTHROPIC_API_KEY` in Vercel. Optionally, `ANTHROPIC_MODEL` sets the model; the default is `claude-sonnet-5-5`. Until the key is added, the Claude buttons are off and everything else works.

## Set up

You need Node 22+, a [Supabase](https://supabase.com) project and (to deploy) a [Vercel](https://vercel.com) account.

### 1. Create the database

In the Supabase dashboard open **SQL Editor**, paste the contents of `supabase/migrations/20261207000000_init.sql` and run it. (With the Supabase CLI you can instead run `supabase link` then `supabase db push`.)

### 2. Configure Auth

In **Authentication**:

1. **Sign In / Providers**: turn **off** “Allow new users to sign up”, so people join only by invitation. Keep **Confirm email** on.
2. **URL Configuration**: set **Site URL** to the app’s address (your Vercel URL). Add `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**` to **Redirect URLs**.

**Email.** Without custom SMTP, Supabase only emails members of your Supabase team, at a few emails an hour, and won’t let you edit the templates. The app works without email:

- Invite people with **Give me a link to send** on the People page.
- Make a one-time **Password link** for anyone who forgets their password.
- Links in Supabase’s default emails are handled by `/auth/callback`.

To send invites and resets by email, add SMTP under **Authentication → Emails → SMTP Settings** (Resend, Postmark or Google Workspace). Then you can point the **Invite user** and **Reset password** templates at the app’s server route, which is more robust:

- Invite: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`
- Reset: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

### 3. Environment variables

```bash
cp .env.example .env.local
```

Fill in the values from **Project Settings → API Keys** (the publishable key and a secret key) and your project URL.

### 4. Create the first admin

1. **Authentication → Users → Add user → Create new user**: your work email and a password, with “Auto confirm user” ticked.
2. In **SQL Editor**:
   ```sql
   update public.profiles
   set role = 'admin', first_name = 'Jack', last_name = 'Molchanov'
   where email = 'you@company.com';
   ```

Everyone else you invite from the app.

### 5. Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in.

### 6. Import the prototype’s courses

1. Open the prototype, go to **Admin → Courses** and click **Export for the new app**. Save `study-lines-export.json`.
2. Sign in to the app as an admin, open **Import** and upload the file.

Importing again updates the same courses. Learner progress isn’t imported, because prototype users were Claude accounts. From a terminal you can also run `npm run import -- study-lines-export.json`, which needs the secret key in `.env.local`.

### 7. Deploy to Vercel

1. Import the `study-lines` repository in Vercel.
2. Add the four environment variables from `.env.example`, with `NEXT_PUBLIC_SITE_URL` set to the production address.
3. Deploy, then set Supabase’s **Site URL** to the same address and add it to **Redirect URLs**.

## Releases: dev first, then production

Two copies of Briefed run side by side:

| Copy | Branch | Address | Database |
| --- | --- | --- | --- |
| Production | `main` | https://briefedwork.com | the live Supabase project |
| Dev | `dev` | https://dev.briefedwork.com | a separate Supabase project with test data |

Every change goes the same way:

1. Commit to `dev` and push. Vercel builds the dev site.
2. Check it on dev.briefedwork.com: the build, sign-in and the pages that changed.
3. Open a pull request from `dev` to `main` that says what is inside.
4. Merge it. Vercel deploys `main` to briefedwork.com.

The dev site shows a blue **Dev site · test data** label in the corner (red, **live data**, if it is still
pointed at the live database). It is kept out of search engines, sends no Google Analytics, and its
invite and reset links point at the dev address.

### Set up the dev site (once)

1. **Supabase.** Create a new project, for example `briefed-dev`. In its SQL editor, paste and run
   `supabase/setup.sql` (all migrations in one file; rebuild it with `npm run db:bundle`). Configure Auth
   as in step 2 above, with Site URL `https://dev.briefedwork.com` and that address plus `/**` in Redirect
   URLs. Create your admin as in step 4.
2. **Vercel → Settings → Environment Variables**, for the **Preview** environment only (choose the `dev`
   branch if asked):
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the dev project's (type **Config**,
     not Secret).
   - `SUPABASE_SECRET_KEY`: the dev project's secret key.
   - `DEV_SITE_URL` = `https://dev.briefedwork.com`.
   - Keep `RESEND_API_KEY` for Production only, so the dev site sends no real emails.
3. **Vercel → Settings → Domains**: add `dev.briefedwork.com` and set its Git branch to `dev`. In Cloudflare
   add the CNAME record Vercel shows (DNS only, grey cloud).
4. **GitHub → Settings → Branches**: add a rule for `main` that requires a pull request before merging.
5. Redeploy `dev` so it picks up the new variables.

## How it fits together

| Path | What it is |
| --- | --- |
| `supabase/migrations/` | Schema, row-level security, `get_quiz()` and `submit_quiz()` |
| `src/proxy.ts` | Refreshes the session cookie on every request and sends signed-out visitors to `/login` |
| `src/lib/auth.ts` | `getMe()`, `requireMe()`, `requireAdmin()`: the only way pages learn who is signed in |
| `src/lib/data.ts` | Reads as the signed-in user, so row-level security decides what they see |
| `src/lib/supabase/admin.ts` | Secret-key client, used only after `requireAdmin()` (invites, roles) |
| `src/components/lesson-body.tsx` | Lesson renderer: blocks, diagrams, Go deeper, Take it further, sources |
| `src/components/quiz.tsx` | Test UI; sends answers to `submit_quiz()` through a Server Action |
| `scripts/import-prototype.ts` | One-off import from the prototype export |

Pass marks are 75% for a station test and 80% for the final exam (`src/lib/types.ts` and `submit_quiz()`).

## Roadmap

- Email through custom SMTP, so invites and password resets go out automatically.
- Single sign-on with Google or Microsoft.
- Assign courses to people or departments, with due dates and reminders.
- Department-level statistics and CSV export of results.
- Fresh question sets on retake.
