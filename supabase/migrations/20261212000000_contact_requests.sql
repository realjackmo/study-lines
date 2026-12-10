-- Contact requests from the landing page ("Bring Briefed to your team" / "Talk to us").
-- Anyone may add a request, signed in or not. Nobody can read them through the API: the developer's
-- Dev page reads them on the server with the secret key.

create table if not exists public.contact_requests (
  id bigint generated always as identity primary key,
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name text not null check (char_length(last_name) between 1 and 80),
  email text not null check (char_length(email) between 6 and 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  company text not null check (char_length(company) between 1 and 120),
  team_size text not null check (team_size in ('1-10', '11-50', '51-200', '201+')),
  email_sent boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists contact_requests_created_at on public.contact_requests (created_at desc);

alter table public.contact_requests enable row level security;

drop policy if exists "anyone can send a contact request" on public.contact_requests;
create policy "anyone can send a contact request" on public.contact_requests
  for insert to anon, authenticated
  with check (email_sent = false);

grant usage on schema public to anon;
grant insert on public.contact_requests to anon, authenticated;
grant all on public.contact_requests to service_role;
grant usage, select on sequence public.contact_requests_id_seq to anon, authenticated, service_role;
