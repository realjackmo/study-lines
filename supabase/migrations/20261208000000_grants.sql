-- Table privileges for the Data API roles.
-- Newer Supabase projects don't grant access on new public tables automatically, so without these
-- every query fails with "permission denied" before row-level security is even checked.
-- RLS policies (in the init migration) still decide which rows each person can see or change.

grant usage on schema public to authenticated, service_role;

-- Signed-in users: reads and writes are filtered by RLS (admins write content; results are
-- written only through submit_quiz()).
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.courses, public.course_lessons, public.lesson_quizzes,
  public.exams, public.course_logs to authenticated;
grant select on public.lesson_results, public.exam_results, public.quiz_attempts to authenticated;

-- Server-side admin client (secret key): invites, password links, import script.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Functions used by policies and the app.
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.get_quiz(text, int) to authenticated;
grant execute on function public.submit_quiz(text, int, int[]) to authenticated;
