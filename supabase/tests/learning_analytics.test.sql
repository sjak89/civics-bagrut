-- Learning analytics: results from every source, the history, lesson checks and study plans.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

-- ---------- Practice ----------
insert into public.practice_questions (id, chapter_id, owner_id, question_type, difficulty, topic,
    prompt, options, correct_index, explanation, rubric, model_answer)
  values ('a-define', 'democracy', '00000000-0000-4000-8000-00000000000a', 'multiple-choice', 1,
      'סובלנות', 'שאלה', array['א', 'ב'], 0, 'x', null, null),
    ('a-case', 'democracy', '00000000-0000-4000-8000-00000000000a', 'open', 3,
      'סובלנות', 'שאלה', null, null, null, '[{"text": "x", "points": 10}]', 'x');
insert into public.practice_sessions (id, user_id, mode, total_items)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'mixed', 5);
insert into public.student_answers (user_id, session_id, position, question_id, status, score,
    is_correct, answer_text, feedback, created_at)
  values
    ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 0, 'a-define',
      'graded', 100, true, 'x', null, '2026-12-01 10:00+02'),
    ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 1, 'a-case',
      'graded', 50, false, 'x', '{"dimensions": {"knowledge": 90, "application": 20}}', '2026-12-01 10:05+02'),
    ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 2, 'a-case',
      'waiting', null, null, 'x', null, '2026-12-01 10:06+02');

select results_eq(
  $$ select item_id, score, knowledge, application from public.learning_results order by answered_at $$,
  $$ values ('a-define', 100, 100, null::int), ('a-case', 50, 90, 20) $$,
  'graded practice counts, and a waiting answer does not');

-- ---------- An oral examination ----------
insert into public.oral_examinations (id, user_id, status, mode, duration_minutes, started_at, ended_at)
  values ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a',
    'completed', 'short', 5, '2026-12-08 10:00+02', '2026-12-08 10:05+02');
insert into public.examination_questions (id, examination_id, user_id, chapter_id, position, prompt, topic, skill)
  select ('60000000-0000-4000-8000-00000000000' || n)::uuid, '50000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-00000000000a', 'democracy', n, 'שאלה', 'סובלנות', skill
  from (values (1, 'intro'), (2, 'definition'), (3, 'scenario'), (4, 'definition')) q (n, skill);
insert into public.examination_answers (question_id, examination_id, user_id, transcript, score)
  select ('60000000-0000-4000-8000-00000000000' || n)::uuid, '50000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-00000000000a', said, score
  from (values (1, 'שלום', 100), (2, 'תשובה', 80), (3, 'תשובה', 30), (4, ' ', 0)) a (n, said, score);
insert into public.examination_reports (examination_id, user_id, overall_score)
  values ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 55);

select results_eq(
  $$ select score, knowledge, application from public.learning_results where source = 'oral' order by score desc $$,
  $$ values (80, 80, null::int), (30, null::int, 30) $$,
  'the opening question and silence are not results');

-- ---------- A written exam ----------
insert into public.written_exams (id, user_id, title, status, settings, parts, started_at, submitted_at,
    graded_at, grade)
  values ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'בחינה',
    'graded', '{}', '[]', '2026-12-15 10:00+02', '2026-12-15 11:00+02', '2026-12-15 11:01+02', 60);
insert into public.written_exam_questions (id, exam_id, user_id, position, part, part_group, type, points,
    chapter_id, topic, prompt)
  select ('80000000-0000-4000-8000-00000000000' || n)::uuid, '70000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-00000000000a', n, 0, 0, 'open', 20, 'democracy', 'סובלנות', 'שאלה'
  from generate_series(1, 3) n;
insert into public.written_exam_keys (question_id, exam_id, user_id, criteria)
  select id, exam_id, user_id, '[{"text": "x", "points": 10, "kind": "knowledge"},
    {"text": "y", "points": 10, "kind": "application"}]' from public.written_exam_questions;
insert into public.written_exam_answers (question_id, exam_id, user_id, answer_text, is_counted, score, feedback)
  select ('80000000-0000-4000-8000-00000000000' || n)::uuid, '70000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-00000000000a', said, counted, score, feedback::jsonb
  from (values (1, 'תשובה', true, 15, '{"criteria": [{"met": "full"}, {"met": "partial"}]}'),
    (2, '', true, 0, null), (3, 'תשובה', false, 20, null)) a (n, said, counted, score, feedback);

select results_eq(
  $$ select score, knowledge, application from public.learning_results where source = 'written' $$,
  $$ values (75, 100, 50) $$,
  'blank answers and answers beyond the required number are not results');

select results_eq($$ select chapter_id, mastery, answers from public.chapter_mastery $$,
  $$ values ('democracy', 67, 5) $$, 'mastery counts all three sources');
select results_eq($$ select week_start::text, grade, answers from public.weekly_grades order by 1 $$,
  $$ values ('2026-11-29', 75, 2), ('2026-12-06', 55, 2), ('2026-12-13', 75, 1) $$,
  'grades per week, from Sunday');

-- ---------- Lesson checks ----------
insert into public.lesson_contents (user_id, lesson_id, content, status)
  select '00000000-0000-4000-8000-00000000000a', id, '{"quiz": [{"correctIndex": 0}, {"correctIndex": 1}]}', 'ready'
    from public.lessons order by id limit 1;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;
select is(public.record_lesson_check(lesson_id, array[0, 1]), 100, 'a right check')
  from public.lesson_contents;
select is(public.record_lesson_check(lesson_id, array[0, 0]), 50, 'a worse one')
  from public.lesson_contents;
select bag_eq($$ select score::int from public.lesson_checks $$, $$ values (100), (50) $$,
  'every try is kept');
select results_eq($$ select check_score::int from public.learning_progress $$, $$ values (100) $$,
  'and the best one is still the score of the lesson');
select throws_ok($$ insert into public.lesson_checks (user_id, lesson_id, score)
  select user_id, lesson_id, 100 from public.lesson_checks limit 1 $$, '42501', null,
  'students cannot add checks themselves');

-- ---------- History ----------
select results_eq(
  $$ select kind, title, mode, score, answered, total from public.learning_history
       where kind <> 'check' order by happened_at $$,
  $$ values ('practice', null, 'mixed', 75, 3, 5), ('oral', null, 'short', 55, null::int, null::int),
       ('written', 'בחינה', null, 60, null, null) $$, 'the history has everything once');
select is((select count(*)::int from public.learning_history where kind = 'check' and mode is not null), 2,
  'and both checks');

-- ---------- Plans ----------
select lives_ok($$ insert into public.study_plans (user_id, plan_date, steps, minutes)
  values ('00000000-0000-4000-8000-00000000000a', '2026-12-22', '[]', 30) $$, 'a plan is saved');
select throws_ok($$ insert into public.study_plans (user_id, plan_date, steps, minutes)
  values ('00000000-0000-4000-8000-00000000000b', '2026-12-22', '[]', 30) $$, '42501', null,
  'but not for another student');
select throws_ok($$ insert into public.study_plans (user_id, plan_date, steps, minutes)
  values ('00000000-0000-4000-8000-00000000000a', '2026-12-23', '{}', 30) $$, '23514');

-- ---------- Privacy ----------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty($$ select 1 from public.learning_results $$, 'results are private');
select is_empty($$ select 1 from public.learning_history $$, 'the history is private');
select is_empty($$ select 1 from public.chapter_mastery $$, 'mastery is private');
select is_empty($$ select 1 from public.weekly_grades $$, 'weekly grades are private');
select is_empty($$ select 1 from public.lesson_checks $$, 'checks are private');
select is_empty($$ select 1 from public.study_plans $$, 'plans are private');
select is_empty($$ update public.study_plans set note = 'x' returning 1 $$, 'and cannot be changed');
set local role anon;
select throws_ok($$ select 1 from public.learning_results $$, '42501');
select throws_ok($$ select 1 from public.study_plans $$, '42501');
reset role;

select * from finish();
rollback;
