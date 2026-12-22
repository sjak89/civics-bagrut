-- The written exam simulator: privacy, the clock, and grades that students cannot touch.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');
create temp table exams (name text primary key, id uuid);
grant all on exams to authenticated, service_role;

create function pg_temp.as_student(p text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-4000-8000-00000000000' || p, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.new_exam(p_name text, p_minutes integer, p_user text default 'a') returns void
language sql as $$
  insert into exams select p_name, public.create_written_exam(
    ('00000000-0000-4000-8000-00000000000' || p_user)::uuid, p_name, '{"chapterIds": []}',
    '[{"title": "א", "points": 100, "groups": [{"required": 2, "points": 50}]}]', p_minutes,
    '{"slots": ["secret"]}', 5);
$$;
create function pg_temp.exam(p_name text) returns uuid language sql as $$
  select id from exams where name = p_name $$;

grant execute on all functions in schema pg_temp to authenticated, service_role;
-- The server works with this role, so its functions are tested with it too.
set local role service_role;

-- ---------- Writing an exam ----------
select pg_temp.new_exam('first', 60);
select isnt(pg_temp.exam('first'), null, 'an exam is created');
select pg_temp.new_exam('second', 60);
select is(pg_temp.exam('second'), null, 'only one exam is written at a time');
delete from exams where id is null;

create temp table claimed as select * from public.claim_written_exam(60);
select is((select id from claimed), pg_temp.exam('first'), 'a runner gets the exam');
select is((select count(*)::int from public.claim_written_exam(60)), 0, 'and nobody else does');
select is(public.save_written_exam_questions(pg_temp.exam('first'), gen_random_uuid(), '[]'), false,
  'a runner without the lease cannot save');
select is(public.save_written_exam_questions(pg_temp.exam('first'), (select lease_id from claimed), '[
  {"part": 0, "group": 0, "type": "open", "points": 50, "chapterId": "democracy", "lessonId": "gone",
   "topic": "פלורליזם", "prompt": "הציגו", "passage": null,
   "criteria": [{"text": "הצגה", "points": 100}], "modelAnswer": "סוד", "factIds": []},
  {"part": 0, "group": 0, "type": "multiple-choice", "points": 50, "chapterId": "democracy",
   "lessonId": "democracy-3", "topic": "פלורליזם", "prompt": "בחרו", "passage": null,
   "options": ["א", "ב", "ג", "ד"], "correctIndex": 2, "explanation": "כי", "factIds": []}]'), true,
  'the questions are saved');
select results_eq($$ select status, draft from public.written_exams $$,
  $$ values ('ready', null::jsonb) $$, 'the exam is ready and the draft is gone');
select is((select lesson_id from public.written_exam_questions where position = 0), null,
  'a lesson that was deleted in the meantime is left out');

-- ---------- Taking an exam ----------
select pg_temp.as_student('a');
set local role authenticated;
select throws_ok('select draft from public.written_exams', '42501', null, 'the draft is hidden');
select is((select count(*)::int from public.written_exam_keys), 0, 'the answers are hidden before handing in');
select throws_ok($$ update public.written_exams set grade = 100 $$, '42501');
select throws_ok($$ update public.written_exam_answers set score = 50 $$, '42501');
select throws_ok($$ select public.save_written_exam_grades(pg_temp.exam('first'), null, 100, '[]') $$, '42501');
select throws_ok($$ select public.claim_written_exam(60) $$, '42501');
select is(public.save_written_answers(pg_temp.exam('first'), '[]'), false, 'no answers before the start');

select public.start_written_exam(pg_temp.exam('first'));
select is((select deadline_at - started_at from public.written_exams), interval '60 minutes', 'the clock runs');
create temp table times as select started_at from public.written_exams;
select public.start_written_exam(pg_temp.exam('first'));
select is((select started_at from public.written_exams), (select started_at from times),
  'starting again does not restart the clock');
select is(public.save_written_answers(pg_temp.exam('first'), (select jsonb_agg(jsonb_build_object(
    'questionId', id, 'text', 'תשובה', 'selected', case when type = 'open' then 1 else 9 end, 'flagged', true))
  from public.written_exam_questions)), true, 'answers are saved');
select results_eq(
  $$ select a.answer_text, a.selected_index::int, a.is_flagged from public.written_exam_answers a
     join public.written_exam_questions q on q.id = a.question_id order by q.position $$,
  $$ values ('תשובה', null::int, true), ('', null, true) $$, 'each type keeps only its own kind of answer');
select is((select count(*)::int from public.written_exam_keys), 0, 'the answers stay hidden during the exam');

-- Another student.
select pg_temp.as_student('b');
select is((select count(*)::int from public.written_exams), 0, 'exams are private');
select is((select count(*)::int from public.written_exam_questions), 0, 'questions are private');
select is((select count(*)::int from public.written_exam_answers), 0, 'answers are private');
select throws_ok($$ select public.start_written_exam(pg_temp.exam('first')) $$, 'P0002');
select throws_ok($$ select public.submit_written_exam(pg_temp.exam('first')) $$, 'P0002');
select throws_ok($$ select public.retry_written_exam(pg_temp.exam('first')) $$, 'P0002');
select is(public.save_written_answers(pg_temp.exam('first'), '[]'), false, 'nobody else can answer');

-- ---------- Handing in and grading ----------
select pg_temp.as_student('a');
select public.submit_written_exam(pg_temp.exam('first'));
select lives_ok($$ select public.submit_written_exam(pg_temp.exam('first')) $$, 'handing in twice is harmless');
select is((select status from public.written_exams), 'grading', 'the exam waits for its grade');
select is(public.save_written_answers(pg_temp.exam('first'), '[]'), false, 'no changes after handing in');
select is((select count(*)::int from public.written_exam_keys), 2, 'the answers are open after handing in');
select pg_temp.as_student('b');
select is((select count(*)::int from public.written_exam_keys), 0, 'but only to the student');

set local role service_role;
truncate claimed;
insert into claimed select * from public.claim_written_exam(60);
select is(public.save_written_exam_grades(pg_temp.exam('first'), (select lease_id from claimed), 45,
  (select jsonb_agg(jsonb_build_object('questionId', id, 'counted', true, 'score', 22.5, 'feedback', null))
     from public.written_exam_questions)), true, 'the grades are saved');
select results_eq($$ select status, grade::int from public.written_exams $$, $$ values ('graded', 45) $$);
select is((select sum(score) from public.written_exam_answers), 45.00, 'with a score for every question');

-- ---------- Time that ran out ----------
select pg_temp.new_exam('timed', 60);
update public.written_exams set status = 'in_progress', started_at = now() - interval '61 minutes',
    deadline_at = now() - interval '30 seconds' where id = pg_temp.exam('timed');
select pg_temp.as_student('a');
set local role authenticated;
select is(public.save_written_answers(pg_temp.exam('timed'), '[]'), true, 'the last save may be a little late');
set local role service_role;
update public.written_exams set deadline_at = now() - interval '2 minutes' where id = pg_temp.exam('timed');
set local role authenticated;
select is(public.save_written_answers(pg_temp.exam('timed'), '[]'), false, 'but not two minutes');
select public.close_expired_exams();
select results_eq(
  $$ select status, submitted_at = deadline_at from public.written_exams where id = pg_temp.exam('timed') $$,
  $$ values ('grading', true) $$, 'an exam whose time is over is handed in');

-- ---------- Limits ----------
set local role service_role;
update public.written_exams set is_stopped = true where status in ('preparing', 'grading');
set local role authenticated;
select public.retry_written_exam(pg_temp.exam('timed'));
select is((select is_stopped from public.written_exams where id = pg_temp.exam('timed')), false,
  'the student can ask for another try');
set local role service_role;
do $$ begin
  for i in 3..5 loop
    perform pg_temp.new_exam('exam ' || i, null);
    update public.written_exams set is_stopped = true where status = 'preparing';
  end loop;
end $$;
select isnt(pg_temp.exam('exam 5'), null, 'five exams a day');
select pg_temp.new_exam('exam 6', null);
select is(pg_temp.exam('exam 6'), null, 'and not six');

select * from finish();
rollback;
