-- Study Lines: initial schema
-- Roles: admin (create, edit, publish, invite, see everyone's results) and employee (study, take tests).
-- Quiz answers live in admin-only tables; employees get questions without answers and are graded by
-- security-definer functions, so correct answers never reach the browser before a test is submitted.

create extension if not exists pgcrypto;

-- ---------- people ----------
create type public.app_role as enum ('admin', 'employee');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_name text not null default '',
  last_name text not null default '',
  department text not null default '',
  position text not null default '',
  role public.app_role not null default 'employee',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- New auth users get a profile. Names come from invite metadata; the role is NEVER taken from
-- metadata (users can set their own metadata), so everyone starts as an employee.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, department, position)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 60),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 60),
    left(coalesce(new.raw_user_meta_data ->> 'department', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'position', ''), 80)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- courses ----------
create table public.courses (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  title text not null,
  summary text not null default '',
  topic text not null default '',
  level text not null default 'Beginner',
  focus text not null default '',
  color smallint not null default 0 check (color between 0 and 3),
  status text not null default 'draft' check (status in ('draft', 'published')),
  resources jsonb not null default '[]'::jsonb,       -- [{title, url, note}]
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint course_id_format check (id ~ '^[a-z0-9]{1,40}$')
);

-- One row per station. content = {body, extra, sources, further}; null until written.
create table public.course_lessons (
  course_id text not null references public.courses (id) on delete cascade,
  position int not null check (position >= 0),
  title text not null,
  goal text not null default '',
  minutes int not null default 8,
  resources jsonb not null default '[]'::jsonb,
  content jsonb,
  generated_at timestamptz,
  edited_at timestamptz,
  primary key (course_id, position)
);

-- Test questions with answers: admins only.
create table public.lesson_quizzes (
  course_id text not null,
  position int not null,
  questions jsonb not null,                            -- [{q, options[], answer, explain}]
  primary key (course_id, position),
  foreign key (course_id, position) references public.course_lessons (course_id, position) on delete cascade
);

create table public.exams (
  course_id text primary key references public.courses (id) on delete cascade,
  questions jsonb not null
);

-- ---------- results ----------
create table public.lesson_results (
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null,
  position int not null,
  best int not null,
  last int not null,
  total int not null,
  tries int not null default 1,
  passed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id, position),
  foreign key (course_id, position) references public.course_lessons (course_id, position) on delete cascade
);

create table public.exam_results (
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  best int not null,
  last int not null,
  total int not null,
  tries int not null default 1,
  passed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

-- Every attempt, for history and statistics. position is null for the final exam.
create table public.quiz_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  position int,
  score int not null,
  total int not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, created_at desc);

-- ---------- change log (filled by the admin tools in phase 2) ----------
create table public.course_logs (
  id bigint generated always as identity primary key,
  course_id text not null,                             -- no FK: entries outlive deleted courses
  course_title text not null default '',
  actor uuid references public.profiles (id) on delete set null,
  action text not null,                                -- created|edited|written|rewritten|published|unpublished|deleted|resources
  target text not null default '',
  changes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index course_logs_course_idx on public.course_logs (course_id, created_at desc);

-- ---------- row-level security ----------
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.lesson_quizzes enable row level security;
alter table public.exams enable row level security;
alter table public.lesson_results enable row level security;
alter table public.exam_results enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.course_logs enable row level security;

create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: admin update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "courses: read published or admin" on public.courses
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "courses: admin write" on public.courses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "lessons: read if course visible" on public.course_lessons
  for select to authenticated using (
    public.is_admin() or exists (select 1 from public.courses c where c.id = course_id and c.status = 'published')
  );
create policy "lessons: admin write" on public.course_lessons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "quizzes: admin only" on public.lesson_quizzes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "exams: admin only" on public.exams
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Results are written only through submit_quiz(); people read their own, admins read all.
create policy "lesson results: own or admin" on public.lesson_results
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "exam results: own or admin" on public.exam_results
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "attempts: own or admin" on public.quiz_attempts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "logs: admin only" on public.course_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- quiz functions ----------
-- Questions without answers. p_position null = final exam.
create or replace function public.get_quiz(p_course text, p_position int default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  qs jsonb;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.courses c where c.id = p_course and (c.status = 'published' or public.is_admin())) then
    raise exception 'Course not available';
  end if;
  if p_position is null then
    select e.questions into qs from public.exams e where e.course_id = p_course;
  else
    select q.questions into qs from public.lesson_quizzes q where q.course_id = p_course and q.position = p_position;
  end if;
  if qs is null then return null; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('q', e ->> 'q', 'options', e -> 'options') order by ord), '[]'::jsonb)
    from jsonb_array_elements(qs) with ordinality as t(e, ord)
  );
end;
$$;

-- Grades a test, records the result and returns per-question feedback.
-- p_answers holds the chosen option index (in the stored order) for each question.
create or replace function public.submit_quiz(p_course text, p_position int, p_answers int[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  qs jsonb;
  n int;
  score int := 0;
  correct int;
  feedback jsonb := '[]'::jsonb;
  threshold numeric;
  passed_now boolean;
  passed_ever boolean;
  i int;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.courses c where c.id = p_course and (c.status = 'published' or public.is_admin())) then
    raise exception 'Course not available';
  end if;

  if p_position is null then
    threshold := 0.8;
    select e.questions into qs from public.exams e where e.course_id = p_course;
    if not public.is_admin() and exists (
      select 1 from public.course_lessons l
      where l.course_id = p_course
        and not exists (select 1 from public.lesson_results r
                        where r.user_id = uid and r.course_id = p_course and r.position = l.position and r.passed)
    ) then
      raise exception 'Pass every station test to unlock the final exam';
    end if;
  else
    threshold := 0.75;
    select q.questions into qs from public.lesson_quizzes q where q.course_id = p_course and q.position = p_position;
    if p_position > 0 and not public.is_admin() and not exists (
      select 1 from public.lesson_results r
      where r.user_id = uid and r.course_id = p_course and r.position = p_position - 1 and r.passed
    ) then
      raise exception 'This station is locked';
    end if;
  end if;

  if qs is null then raise exception 'This test is not ready yet'; end if;
  n := jsonb_array_length(qs);
  if coalesce(array_length(p_answers, 1), 0) <> n then raise exception 'Answer every question'; end if;

  for i in 0 .. n - 1 loop
    correct := (qs -> i ->> 'answer')::int;
    if p_answers[i + 1] = correct then score := score + 1; end if;
    feedback := feedback || jsonb_build_array(jsonb_build_object(
      'answer', correct, 'explain', qs -> i ->> 'explain', 'correct', p_answers[i + 1] = correct));
  end loop;
  passed_now := score::numeric / n >= threshold;

  if p_position is null then
    insert into public.exam_results as r (user_id, course_id, best, last, total, tries, passed, updated_at)
    values (uid, p_course, score, score, n, 1, passed_now, now())
    on conflict (user_id, course_id) do update
      set best = greatest(r.best, excluded.best), last = excluded.last, total = excluded.total,
          tries = r.tries + 1, passed = r.passed or excluded.passed, updated_at = now()
    returning r.passed into passed_ever;
  else
    insert into public.lesson_results as r (user_id, course_id, position, best, last, total, tries, passed, updated_at)
    values (uid, p_course, p_position, score, score, n, 1, passed_now, now())
    on conflict (user_id, course_id, position) do update
      set best = greatest(r.best, excluded.best), last = excluded.last, total = excluded.total,
          tries = r.tries + 1, passed = r.passed or excluded.passed, updated_at = now()
    returning r.passed into passed_ever;
  end if;

  insert into public.quiz_attempts (user_id, course_id, position, score, total, passed)
  values (uid, p_course, p_position, score, n, passed_now);

  return jsonb_build_object('score', score, 'total', n, 'passed', passed_now, 'passedEver', passed_ever, 'feedback', feedback);
end;
$$;

revoke all on function public.submit_quiz(text, int, int[]) from public, anon;
revoke all on function public.get_quiz(text, int) from public, anon;
grant execute on function public.submit_quiz(text, int, int[]) to authenticated;
grant execute on function public.get_quiz(text, int) to authenticated;
