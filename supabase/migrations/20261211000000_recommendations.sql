-- Course recommendations: an admin recommends a published course to a person, and it shows first
-- on that person's home page until they finish it.

create table if not exists public.course_recommendations (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  note text not null default '',
  recommended_by uuid references public.profiles (id) on delete set null,
  recommended_by_name text not null default '',   -- shown to the learner, who can't read other profiles
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);
create index if not exists course_recommendations_user on public.course_recommendations (user_id);

alter table public.course_recommendations enable row level security;

create policy "recommendations: read own or admin" on public.course_recommendations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "recommendations: admin write" on public.course_recommendations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.course_recommendations to authenticated;
grant all on public.course_recommendations to service_role;
grant usage, select on sequence public.course_recommendations_id_seq to authenticated, service_role;
