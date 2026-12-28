-- A daily reminder to study, sent to the installed app at the hour that the student chose.
-- Every minute the database looks for reminders whose time has come. Only when there are some it
-- wakes the Edge Function `study-reminder`, which sends them.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- One row for each device, because permission to notify is given on each device.
create table public.study_reminders (
  -- The address of the device at Apple, Google, Mozilla or Microsoft. The server sends requests to
  -- it, so no other address is accepted.
  endpoint text primary key check (char_length(endpoint) <= 1000 and endpoint ~
    '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  user_id uuid not null references public.users (id) on delete cascade,
  -- The keys of the device, with which its messages are encrypted.
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  -- By the clock in Israel.
  remind_at time not null,
  -- The last day on which this reminder was sent, or did not have to be.
  last_sent_on date,
  created_at timestamptz not null default now()
);
create index study_reminders_user_idx on public.study_reminders (user_id);
alter table public.study_reminders enable row level security;
create policy "Students read their own reminders" on public.study_reminders
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students delete their own reminders" on public.study_reminders
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.study_reminders to authenticated;
grant all on public.study_reminders to service_role;

-- Turns the reminder of a device on, or moves it to another hour. A device that another student
-- used before now belongs to whoever is signed in on it.
create function public.save_study_reminder(
  p_endpoint text, p_p256dh text, p_auth text, p_remind_at time
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_now timestamp := now() at time zone 'Asia/Jerusalem';
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.study_reminders as r
      (endpoint, user_id, p256dh, auth, remind_at, last_sent_on)
    values (p_endpoint, v_user, p_p256dh, p_auth, p_remind_at,
      -- An hour that has passed today starts tomorrow.
      case when p_remind_at <= v_now::time then v_now::date end)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh,
      auth = excluded.auth, remind_at = excluded.remind_at, last_sent_on = excluded.last_sent_on,
      created_at = now();
  -- Nobody has more phones than this. It keeps one account from filling the table.
  delete from public.study_reminders where user_id = v_user and endpoint not in (
    select endpoint from public.study_reminders where user_id = v_user
      order by created_at desc, endpoint = p_endpoint desc limit 5);
end;
$$;
revoke execute on function public.save_study_reminder(text, text, text, time) from public, anon;
grant execute on function public.save_study_reminder(text, text, text, time) to authenticated;

-- ---------- Sending ----------

-- After a failure it is tried again for half an hour. Later than that it would only surprise.
create function private.is_reminder_due(r public.study_reminders, p_now timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (r.last_sent_on is null or r.last_sent_on < local::date)
    and local >= local::date + r.remind_at
    and local < local::date + r.remind_at + interval '30 minutes'
  from (select p_now at time zone 'Asia/Jerusalem' as local) clock;
$$;

-- Takes the reminders whose time has come, so that none is sent twice. For the Edge Function.
create function private.claim_study_reminders(p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text)
language sql
set search_path = ''
as $$
  update public.study_reminders r set last_sent_on = (p_now at time zone 'Asia/Jerusalem')::date
    where private.is_reminder_due(r, p_now)
    returning r.endpoint, r.p256dh, r.auth;
$$;

-- The function proves with this token that the call comes from the database. The function itself
-- saves its address and its keys in Vault when it is first asked for its public key.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'study_reminder_token');

create function private.wake_study_reminder()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_url text;
  v_token text;
begin
  if not exists (select from public.study_reminders r where private.is_reminder_due(r, now())) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'study_reminder_url';
  select decrypted_secret into v_token
    from vault.decrypted_secrets where name = 'study_reminder_token';
  if v_url is null or v_token is null then return; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminder-token', v_token),
    timeout_milliseconds := 30000);
end;
$$;

select cron.schedule('study-reminders', '* * * * *', 'select private.wake_study_reminder()');
-- pg_cron keeps a row for every run, which would slowly fill the free database.
select cron.schedule('study-reminders-log', '20 1 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '2 days' $$);
