-- Accounts: one `users` row and one `profiles` row per Supabase Auth user.

-- Nothing in `public` is reachable by the API roles unless a migration grants it.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- Helpers and trigger functions live here. The schema is not exposed by the API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Account facts the application needs to join on. Managed by triggers, never by students.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- What the student can edit about themselves.
create table public.profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  exam_date date,
  daily_goal_minutes smallint not null default 30 check (daily_goal_minutes between 5 and 480),
  text_size text not null default 'normal' check (text_size in ('normal', 'large')),
  reduce_motion boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger users_updated_at before update on public.users
  for each row execute function private.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email) values (new.id, new.email);
  insert into public.profiles (user_id, display_name)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

alter table public.users enable row level security;
alter table public.profiles enable row level security;

create policy "Students read their own account" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "Students read their own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students update their own profile" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.users, public.profiles to authenticated;
grant update (display_name, exam_date, daily_goal_minutes, text_size, reduce_motion)
  on public.profiles to authenticated;
grant all on public.users, public.profiles to service_role;
