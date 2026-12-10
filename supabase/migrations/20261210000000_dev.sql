-- Dev pages: a log of Claude calls (for cost by feature), lesson grades (Evals) and small settings.
-- Only the server reads and writes these, with the secret key, after checking the developer.
-- Row-level security is on with no policies, so signed-in users can't reach them directly.

create table if not exists public.ai_calls (
  id bigint generated always as identity primary key,
  feature text not null,                -- outline | lesson | further | exam | judge
  model text not null,
  prompt_name text,
  prompt_version int,                   -- null when the built-in copy was used
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  ok boolean not null default true,
  trace_id text,
  course_id text,
  position int,
  created_at timestamptz not null default now()
);
create index if not exists ai_calls_created_at on public.ai_calls (created_at desc);

create table if not exists public.lesson_grades (
  id bigint generated always as identity primary key,
  course_id text not null,
  position int not null,
  course_title text not null default '',
  lesson_title text not null default '',
  accuracy int check (accuracy between 1 and 5),
  clarity int check (clarity between 1 and 5),
  test_quality int check (test_quality between 1 and 5),
  reason text not null default '',
  writer_version int,                   -- Lesson writer version that wrote it, when known
  judge_version int,
  trace_id text,
  graded_at timestamptz not null default now(),
  foreign key (course_id, position) references public.course_lessons (course_id, position) on delete cascade
);
create index if not exists lesson_grades_graded_at on public.lesson_grades (graded_at desc);
create index if not exists lesson_grades_lesson on public.lesson_grades (course_id, position);

create table if not exists public.dev_settings (
  key text primary key,
  value jsonb not null
);

alter table public.ai_calls enable row level security;
alter table public.lesson_grades enable row level security;
alter table public.dev_settings enable row level security;

grant all on public.ai_calls, public.lesson_grades, public.dev_settings to service_role;
grant all on all sequences in schema public to service_role;
