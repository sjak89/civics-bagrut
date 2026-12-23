-- Proves that one student can never read or change another student's rows.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Two students, Noa and Dan.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local', '{"display_name": "  נועה  "}'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local', '{}');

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
grant usage on schema extensions to anon, authenticated;
grant execute on function pg_temp.sign_in(text), pg_temp.sign_out() to authenticated, anon;

-- Every table in public is protected.
select is_empty(
  $$ select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'RLS is on for every table');
select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'PUBLIC') $$,
  'signed-out visitors have no table privileges');
select is_empty(
  $$ select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
      and has_function_privilege('anon', p.oid, 'execute') $$,
  'signed-out visitors can run no function');

-- Signing up creates the account and the profile.
select is((select display_name from public.profiles
  where user_id = '00000000-0000-4000-8000-00000000000a'), 'נועה', 'profile name is trimmed');
select is((select count(*)::int from public.users
  where id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')),
  2, 'both accounts exist');

-- One row for Noa in every private table.
insert into public.oral_examinations (id, user_id, duration_minutes)
  values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 15);
insert into public.examination_questions (id, examination_id, user_id, position, prompt)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-00000000000a', 0, 'שאלה');
insert into public.examination_answers (question_id, examination_id, user_id, transcript)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-00000000000a', 'תשובה');
insert into public.examination_reports (examination_id, user_id, overall_score)
  values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 80);
insert into public.uploaded_documents (id, user_id, file_name, mime_type, size_bytes, storage_path)
  values ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a',
          'סיכום.pdf', 'application/pdf', 10,
          '00000000-0000-4000-8000-00000000000a/30000000-0000-4000-8000-000000000001.pdf');
insert into public.document_processing_jobs (document_id, user_id)
  values ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a');
insert into public.curriculum_chapters (id, owner_id, position, title)
  values ('noa-chapter', '00000000-0000-4000-8000-00000000000a', 1, 'פרק פרטי');
insert into public.lessons (id, chapter_id, owner_id, position, title, estimated_minutes)
  values ('noa-lesson', 'noa-chapter', '00000000-0000-4000-8000-00000000000a', 1, 'שיעור פרטי', 5);
insert into public.concepts (id, chapter_id, owner_id, term, definition)
  values ('noa-concept', 'noa-chapter', '00000000-0000-4000-8000-00000000000a', 'מושג', 'הגדרה');
insert into public.flashcards (id, chapter_id, owner_id, topic, front, back)
  values ('noa-card', 'noa-chapter', '00000000-0000-4000-8000-00000000000a', 'נושא', 'א', 'ב');
insert into public.practice_questions
  (id, chapter_id, owner_id, question_type, topic, prompt, options, correct_index, explanation)
  values ('noa-question', 'noa-chapter', '00000000-0000-4000-8000-00000000000a',
          'multiple-choice', 'נושא', 'שאלה', array['א', 'ב'], 0, 'הסבר');
insert into storage.objects (bucket_id, name, owner_id) values ('study-materials',
  '00000000-0000-4000-8000-00000000000a/30000000-0000-4000-8000-000000000001.pdf',
  '00000000-0000-4000-8000-00000000000a');

-- Noa works.
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000a');
select throws_ok($$ insert into public.practice_sessions (id, user_id, mode, total_items)
  values ('40000000-0000-4000-8000-000000000001', auth.uid(), 'mixed', 3) $$, '42501', null,
  'only the server starts a round');
select pg_temp.sign_out();
insert into public.practice_sessions (id, user_id, mode, total_items)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'mixed', 3);
insert into public.practice_session_items (session_id, user_id, position, question_id, flashcard_id)
  values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 0, 'mc-1', null),
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 1, 'op-1', null),
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 2, null, 'fc-1');
insert into public.student_answers
  (user_id, session_id, position, question_id, flashcard_id, selected_index, answer_text, rating,
   score, is_correct)
  values
  ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 0, 'mc-1',
   null, 0, null, null, 0, false),
  ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 1, 'op-1',
   null, null, 'תשובה', null, 67, false),
  ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 2, null,
   'fc-1', null, null, 'known', 100, true);
insert into public.flashcard_reviews (user_id, flashcard_id, last_rating, due_at)
  values ('00000000-0000-4000-8000-00000000000a', 'fc-1', 'known', now());
insert into public.ai_usage (user_id, day, kind, uses)
  values ('00000000-0000-4000-8000-00000000000a', current_date, 'grading', 1);
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000a');
select results_eq(
  $$ select status, answered_items::int, correct_items::int from public.practice_sessions $$,
  $$ values ('completed', 3, 1) $$, 'the session is totalled and closed');
select results_eq($$ select chapter_id, mastery, answers from public.chapter_mastery $$,
  $$ values ('democracy', 34, 2) $$, 'chapter mastery leaves flashcards out');
select results_eq($$ select grade from public.weekly_grades $$, $$ values (34) $$, 'weekly grade');
select lives_ok($$ insert into public.learning_progress (user_id, lesson_id, status)
  values (auth.uid(), 'democracy-1', 'completed') $$, 'complete a lesson');
select isnt((select completed_at from public.learning_progress), null, 'completion time is stamped');
select lives_ok('select public.record_study_time(60)', 'study time');
select lives_ok('select public.record_study_time(60)', 'second heartbeat straight away');
select results_eq(
  $$ select study_seconds, answers_total, answers_correct, lessons_completed from public.study_statistics $$,
  $$ values (60, 3, 1, 1) $$, 'daily totals; the double heartbeat adds nothing');
select lives_ok($$ update public.learning_progress set status = 'in_progress' $$, 'undo a lesson');
select is((select lessons_completed from public.study_statistics), 0, 'undo lowers the count');
select lives_ok($$ update public.profiles set display_name = 'נועה כהן' $$, 'edit own profile');

-- Noa cannot give herself grades or statuses.
select throws_ok($$ insert into public.student_answers (user_id, session_id, position, flashcard_id, rating, score, is_correct)
  values (auth.uid(), '40000000-0000-4000-8000-000000000001', 9, 'fc-1', 'known', 100, true) $$, '42501');
select throws_ok($$ update public.flashcard_reviews set due_at = now() $$, '42501');
select throws_ok($$ delete from public.ai_usage $$, '42501');
select throws_ok($$ select public.count_ai_use(auth.uid(), 'grading', 1000) $$, '42501');
select throws_ok($$ select public.refresh_practice_material(auth.uid()) $$, '42501');
select throws_ok($$ update public.practice_sessions set correct_items = 3 $$, '42501');
select throws_ok($$ update public.student_answers set score = 100 $$, '42501');
select throws_ok($$ update public.study_statistics set study_seconds = 9999 $$, '42501');
select throws_ok($$ insert into public.examination_reports (examination_id, user_id, overall_score)
  values ('10000000-0000-4000-8000-000000000001', auth.uid(), 100) $$, '42501');
select throws_ok($$ update public.uploaded_documents set status = 'completed' $$, '42501');
select throws_ok($$ update public.practice_questions set correct_index = 1 $$, '42501');
select throws_ok($$ select public.record_study_time(100000) $$, '22023');

-- Dan sees shared content and nothing of Noa's.
select pg_temp.sign_in('00000000-0000-4000-8000-00000000000b');
select is((select count(*)::int from public.curriculum_chapters), 12, 'shared chapters only');
select is_empty('select 1 from ' || t || ' where ' || c || ' = ''00000000-0000-4000-8000-00000000000a''',
    'Dan sees nothing of Noa in ' || t)
  from (values
    ('public.users', 'id'), ('public.profiles', 'user_id'),
    ('public.curriculum_chapters', 'owner_id'), ('public.lessons', 'owner_id'),
    ('public.concepts', 'owner_id'), ('public.flashcards', 'owner_id'),
    ('public.practice_questions', 'owner_id'), ('public.learning_progress', 'user_id'),
    ('public.practice_sessions', 'user_id'), ('public.student_answers', 'user_id'),
    ('public.practice_session_items', 'user_id'), ('public.flashcard_reviews', 'user_id'),
    ('public.ai_usage', 'user_id'), ('public.question_results', 'user_id'),
    ('public.topic_results', 'user_id'),
    ('public.study_statistics', 'user_id'), ('public.chapter_mastery', 'user_id'),
    ('public.weekly_grades', 'user_id'), ('public.oral_examinations', 'user_id'),
    ('public.examination_questions', 'user_id'), ('public.examination_answers', 'user_id'),
    ('public.examination_reports', 'user_id'), ('public.uploaded_documents', 'user_id'),
    ('public.document_processing_jobs', 'user_id')
  ) as private_tables (t, c);
select is_empty($$ select 1 from storage.objects where bucket_id = 'study-materials' $$,
  'Dan sees no files');

-- Dan cannot write as Noa or into her rows.
select is_empty($$ update public.profiles set display_name = 'x'
  where user_id = '00000000-0000-4000-8000-00000000000a' returning 1 $$, 'cannot edit her profile');
select is_empty($$ delete from public.uploaded_documents returning 1 $$, 'cannot delete her documents');
select throws_ok($$ insert into public.practice_sessions (user_id, mode, total_items)
  values ('00000000-0000-4000-8000-00000000000a', 'open', 1) $$, '42501');
select throws_ok($$ insert into public.student_answers (user_id, session_id, position, flashcard_id, rating)
  values (auth.uid(), '40000000-0000-4000-8000-000000000001', 5, 'fc-1', 'known') $$, '42501', null,
  'cannot answer in her session');
select throws_ok($$ insert into public.learning_progress (user_id, lesson_id)
  values (auth.uid(), 'noa-lesson') $$, '42501', null, 'cannot start her private lesson');
select throws_ok($$ insert into public.uploaded_documents (id, user_id, file_name, mime_type, size_bytes, storage_path)
  values ('30000000-0000-4000-8000-000000000002', auth.uid(), 'x.pdf', 'application/pdf', 1,
  '00000000-0000-4000-8000-00000000000a/30000000-0000-4000-8000-000000000002.pdf') $$, '23514', null,
  'cannot point a document at her folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('study-materials',
  '00000000-0000-4000-8000-00000000000a/evil.pdf') $$, '42501', null, 'cannot upload into her folder');

-- A signed-out visitor gets nothing.
select pg_temp.sign_out();
select set_config('role', 'anon', true);
select throws_ok('select 1 from public.' || t, '42501', null, 'anon cannot read ' || t)
  from unnest(array['users', 'profiles', 'lessons', 'student_answers', 'uploaded_documents',
                    'examination_reports', 'study_statistics']) as t;
select pg_temp.sign_out();

-- Deleting an account removes everything.
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.student_answers
  where user_id = '00000000-0000-4000-8000-00000000000a'), 0, 'answers are deleted with the account');
select is((select count(*)::int from public.curriculum_chapters where id = 'noa-chapter'), 0,
  'private content is deleted with the account');

select * from finish();
rollback;
