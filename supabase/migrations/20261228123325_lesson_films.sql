-- The animated films of lessons. A film is made once and then starts at once. The films of the
-- ready lessons, which are the same for everybody, have no owner. A film of a lesson that was
-- written from a student's own documents belongs to that student.
create table public.lesson_films (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  -- A hash of the lesson's text, so that a new text gets new films.
  lesson_key text not null check (char_length(lesson_key) between 1 and 100),
  parts jsonb not null check (jsonb_typeof(parts) = 'array'),
  created_at timestamptz not null default now()
);
create index lesson_films_key_idx on public.lesson_films (lesson_key, created_at desc);
create index lesson_films_user_idx on public.lesson_films (user_id);

alter table public.lesson_films enable row level security;
revoke all on public.lesson_films from anon, authenticated;
grant select on public.lesson_films to authenticated;
create policy "Students see their own films and the shared ones" on public.lesson_films
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
grant all on public.lesson_films to service_role;
