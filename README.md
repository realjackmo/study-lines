# Study Lines

A learning portal for the team. Every course is a metro line and every lesson a station: read the lesson, pass its test to unlock the next station, then pass the final exam to complete the line.

Built with **Next.js 16** (App Router, Cache Components), **Supabase** (Auth, Postgres, row-level security) and **Vercel**. It replaces the prototype that ran as a Claude artifact.

## What works today (phase 1: foundation)

- Email and password sign-in, password reset, sign-out.
- Invitations: admins invite people from **People** with a one-time link (or by email once SMTP is set up), make password links, and set who is an admin.
- Roles from the database, never from the browser: **admins** see drafts and everyone’s data; **employees** see published courses and their own results.
- Personal dashboard: progress, recent results, “pick up where you left off”.
- Course library, the metro-line course page, lessons (text, diagrams, “Go deeper”, “Take it further”, sources), station tests and the final exam.
- Tests are graded in the database by `submit_quiz()`. The correct answers never reach an employee’s browser, and station locks are enforced on the server.
- Import of courses, lessons, tests and exams from the prototype, on the admin **Import** page.

Coming next: see [Roadmap](#roadmap).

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

**Phase 2: authoring and admin**

- Course and lesson editor (text, blocks, diagrams, Go deeper, Take it further, sources, tests, exam), with Draft → Published.
- Writing outlines, lessons, recommendations and exams with Claude (Anthropic API, server-side).
- Course change logs: who, when, and what was added, rewritten or deleted.
- People: per-person results and statistics; team progress table; bulk import.

**Later**

- Single sign-on with Google or Microsoft.
- Reminders and assignments.
