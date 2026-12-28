-- The spoken oral examination: its steps, its limits and what a student may see.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

-- ---------- The daily limit ----------
select ok(public.count_oral_exam('00000000-0000-4000-8000-00000000000a', 1), 'the first one is allowed');
select ok(not public.count_oral_exam('00000000-0000-4000-8000-00000000000a', 1), 'one over the limit is not');
select ok(public.count_oral_exam('00000000-0000-4000-8000-00000000000b', 1), 'every student has their own count');

-- ---------- The steps ----------
create temporary table exams (name text, id uuid);
grant select on exams to authenticated;
insert into exams select 'old', public.start_oral_exam(
  '00000000-0000-4000-8000-00000000000a', 'short', 7, '[]', '{"prompt": "פתיחה"}');
insert into exams select 'a', public.start_oral_exam(
  '00000000-0000-4000-8000-00000000000a', 'short', 7, '[{"secret": 1}]', '{"prompt": "פתיחה"}');
insert into exams select 'b', public.start_oral_exam(
  '00000000-0000-4000-8000-00000000000b', 'short', 7, '[]', '{"prompt": "פתיחה"}');
select is((select status from public.oral_examinations where id = (select id from exams where name = 'old')),
  'abandoned', 'a new examination ends the one that was left in the middle');

create function pg_temp.a() returns uuid language sql as $$ select id from exams where name = 'a' $$;
create function pg_temp.ask(step integer) returns boolean language sql as $$
  select public.advance_oral_exam(pg_temp.a(), step, 20, 'full',
    '{"prompt": "שאלה", "skill": "definition", "difficulty": 1, "topic": "נושא", "number": 1,
      "chapterId": "no-such-chapter", "lessonId": "no-such-lesson"}', false)
$$;
select ok(pg_temp.ask(0), 'the examination moves on');
select ok(not pg_temp.ask(0), 'the same request again does not skip a question');
select is((select count(*)::int from public.examination_questions where examination_id = pg_temp.a()), 2,
  'only one question was added');
select ok(public.advance_oral_exam(pg_temp.a(), 1, 10, null, null, false), 'a follow-up is a step too');
select results_eq(
  $$ select elapsed_seconds, step from public.oral_examinations where id = pg_temp.a() $$,
  $$ values (20, 2) $$, 'the clock never goes back');
select is((select follow_ups::int from public.examination_questions
  where examination_id = pg_temp.a() and position = 1), 1, 'the follow-up is counted');

-- ---------- Questions of past examinations ----------
insert into exams select 'real', public.start_oral_exam('00000000-0000-4000-8000-00000000000b', 'short', 7, '[]',
  '{"prompt": "שאלה", "skill": "definition", "difficulty": 1, "topic": "נושא", "number": 4,
    "chapterId": "democracy", "lessonId": "democracy-1", "source": "קיץ תשע״ח"}', true);
select results_eq(
  $$ select q.skill, q.plan_number::int, q.source, q.lesson_id, e.with_help from public.examination_questions q
     join public.oral_examinations e on e.id = q.examination_id
     where e.id = (select id from exams where name = 'real') $$,
  $$ values ('definition', 4, 'קיץ תשע״ח', 'democracy-1', true) $$, 'the first question can be a real one');
delete from public.oral_examinations where id = (select id from exams where name = 'real');

-- ---------- The transcript ----------
select public.save_oral_exam_turns(pg_temp.a(),
  '[{"key": "1", "position": 1, "role": "student", "via": "voice", "text": "תשוב", "at": 5}]');
select public.save_oral_exam_turns(pg_temp.a(),
  '[{"key": "1", "position": 1, "role": "student", "via": "voice", "text": "תשובה מלאה", "at": 5}]');
select results_eq(
  $$ select text from public.examination_turns where examination_id = pg_temp.a() $$,
  array['תשובה מלאה'], 'a turn that grew is corrected and not repeated');

-- ---------- Connections, grading and the report ----------
select ok(public.count_voice_connection(pg_temp.a(), 1), 'a connection');
select ok(not public.count_voice_connection(pg_temp.a(), 1), 'connections have a limit');
select ok(not public.claim_oral_exam_grading(pg_temp.a(), 60), 'an open examination is not graded');
update public.oral_examinations set status = 'grading', ended_at = now() where id = pg_temp.a();
select ok(not pg_temp.ask(2), 'nothing is asked after the end');
select public.save_oral_exam_turns(pg_temp.a(),
  '[{"key": "2", "position": 1, "role": "student", "via": "voice", "text": "תוספת", "at": 9}]');
select is((select count(*)::int from public.examination_turns where examination_id = pg_temp.a()), 1,
  'nothing is added to an answer after the end');
select ok(public.claim_oral_exam_grading(pg_temp.a(), 60), 'the first request grades');
select ok(not public.claim_oral_exam_grading(pg_temp.a(), 60), 'a second one at the same time does not');
update public.oral_examinations set grading_until = now() - interval '1 second' where id = pg_temp.a();
select ok(public.claim_oral_exam_grading(pg_temp.a(), 60), 'a grading that was cut off is taken over');
create function pg_temp.report() returns void language sql as $$
  select public.save_oral_exam_report(pg_temp.a(),
    (select jsonb_agg(jsonb_build_object('question_id', id, 'transcript', 'תשובה מלאה', 'score', 80,
      'evaluation', '{}'::jsonb)) from public.examination_questions
      where examination_id = pg_temp.a() and position = 1),
    '{"overall_score": 80, "category_scores": {}, "summary": "סיכום", "strengths": [], "weaknesses": [],
      "recommendations": [], "practice": [], "lesson_ids": [], "question_count": 1}')
$$;
select pg_temp.report();
select lives_ok('select pg_temp.report()', 'saving a report twice changes nothing');
select results_eq(
  $$ select e.status, r.overall_score::int from public.oral_examinations e
     join public.examination_reports r on r.examination_id = e.id where e.id = pg_temp.a() $$,
  $$ values ('completed', 80) $$, 'the report completes the examination');

-- ---------- As a student ----------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}';
select throws_ok('select * from public.examination_plans', '42501', null, 'the prepared questions are secret');
select throws_ok('select * from public.bagrut_questions', '42501', null, 'the answer keys are secret');
select results_eq('select distinct user_id::text from public.examination_questions',
  array['00000000-0000-4000-8000-00000000000a'], 'students see only their own questions');
select results_eq('select text from public.examination_turns', array['תשובה מלאה'], 'and their own transcript');
select results_eq('select user_id::text from public.oral_exam_usage',
  array['00000000-0000-4000-8000-00000000000a'], 'and their own count');
select throws_ok('update public.examination_reports set overall_score = 100', '42501', null,
  'nobody changes their own grade');
select throws_ok($$ update public.examination_turns set text = 'x' $$, '42501', null,
  'nobody changes what they said');
select throws_ok('update public.oral_exam_usage set examinations = 0', '42501');
select throws_ok(
  $$ select public.advance_oral_exam((select id from exams where name = 'a'), 2, 0, null, null, true) $$, '42501');
select throws_ok($$ select public.count_oral_exam('00000000-0000-4000-8000-00000000000a', 9) $$, '42501');
delete from public.oral_examinations;
reset role;
select results_eq('select id from public.oral_examinations', $$ select id from exams where name = 'b' $$,
  'students delete their own examinations and no others');
select is((select count(*)::int from public.examination_turns), 0, 'the transcript goes with the examination');
select is((select examinations from public.oral_exam_usage where user_id = '00000000-0000-4000-8000-00000000000a'),
  1, 'deleting does not reset the count');

select * from finish();
rollback;
