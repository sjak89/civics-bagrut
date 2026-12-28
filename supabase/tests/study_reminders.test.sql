-- The daily reminder: who may change it, and when it is due.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

create function pg_temp.sign_in(p_user text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.sign_out() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
grant usage on schema extensions to authenticated;
grant execute on function pg_temp.sign_in(text), pg_temp.sign_out() to authenticated;

-- ---------- Saving ----------
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000a');
select public.save_study_reminder('https://web.push.apple.com/one', 'key', 'auth', '17:00');
select public.save_study_reminder('https://web.push.apple.com/one', 'key', 'auth', '18:30');
select results_eq('select remind_at from public.study_reminders', array['18:30'::time],
  'another hour replaces the first');
select throws_ok(
  $$ select public.save_study_reminder('https://example.com/push.apple.com/', 'k', 'a', '17:00') $$,
  '23514', null, 'the server never sends to an address that is no push service');
select throws_ok(
  $$ insert into public.study_reminders (endpoint, user_id, p256dh, auth, remind_at) values
      ('https://web.push.apple.com/x', '00000000-0000-4000-8000-00000000000b', 'k', 'a', '17:00') $$,
  '42501', null, 'nobody writes a reminder for someone else');

select pg_temp.sign_in('00000000-0000-4000-8000-00000000000b');
select is_empty('select 1 from public.study_reminders', 'another student does not see it');
delete from public.study_reminders;
select pg_temp.sign_out();
select is((select count(*)::int from public.study_reminders), 1, 'and cannot turn it off');
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000b');
select public.save_study_reminder('https://web.push.apple.com/one', 'key', 'auth', '17:00');
select is((select count(*)::int from public.study_reminders), 1,
  'a phone that changed hands belongs to whoever signed in on it');
select public.save_study_reminder('https://web.push.apple.com/' || n, 'key', 'auth', '17:00')
  from generate_series(1, 8) n;
select is((select count(*)::int from public.study_reminders), 5, 'an account keeps five devices');
delete from public.study_reminders;
select is_empty('select 1 from public.study_reminders', 'a student turns their own reminder off');
select pg_temp.sign_out();

-- ---------- Timing ----------
-- Israel is two hours ahead of UTC in winter and three in summer.
create function pg_temp.sent_at(p_now timestamptz) returns integer language sql as $$
  select count(*)::int from private.claim_study_reminders(p_now);
$$;
insert into public.study_reminders (endpoint, user_id, p256dh, auth, remind_at) values
  ('https://fcm.googleapis.com/a', '00000000-0000-4000-8000-00000000000a', 'k', 'a', '17:00');
select is(pg_temp.sent_at('2026-12-28 14:59Z'), 0, 'not a minute early');
select is(pg_temp.sent_at('2026-12-28 15:00Z'), 1, 'at five in winter');
select is(pg_temp.sent_at('2026-12-28 15:01Z'), 0, 'once a day');
select is(pg_temp.sent_at('2026-12-29 15:29Z'), 1, 'a late minute still counts');
select is(pg_temp.sent_at('2026-12-30 15:30Z'), 0, 'half an hour late does not');
select is(pg_temp.sent_at('2027-07-01 14:00Z'), 1, 'at five in summer');
update public.study_reminders set remind_at = '23:59', last_sent_on = null;
select is(pg_temp.sent_at('2026-12-28 21:59Z'), 1, 'the last minute of the day works');
select is(pg_temp.sent_at('2026-12-28 22:01Z'), 0, 'and does not run into the next day');

-- An hour that has passed today waits for tomorrow.
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000a');
select public.save_study_reminder('https://fcm.googleapis.com/a', 'k', 'a',
  (now() at time zone 'Asia/Jerusalem')::time);
select pg_temp.sign_out();
select is(pg_temp.sent_at(now()), 0, 'choosing the present minute does not send at once');

select ok(not has_function_privilege('authenticated', 'private.claim_study_reminders(timestamptz)', 'execute'),
  'students cannot run the sending');
select isnt_empty($$ select 1 from cron.job where jobname = 'study-reminders' and active $$,
  'the database looks every minute');
select * from finish();
rollback;
