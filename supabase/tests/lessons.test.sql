-- Lessons: privacy, planning, outdated texts and the check at the end of a lesson.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

-- Each student has one document with one fact about one concept.
insert into public.uploaded_documents (id, user_id, file_name, mime_type, size_bytes, storage_path, uploaded_at)
  select ('30000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    'א.txt', 'text/plain', 10,
    '00000000-0000-4000-8000-00000000000' || s || '/30000000-0000-4000-8000-00000000000' || s || '.txt', now()
  from unnest(array['a', 'b']) s;
insert into public.document_sections (id, document_id, user_id, position, text, page_start, page_end)
  select ('50000000-0000-4000-8000-00000000000' || s)::uuid, ('30000000-0000-4000-8000-00000000000' || s)::uuid,
    ('00000000-0000-4000-8000-00000000000' || s)::uuid, 1, 'טקסט', 1, 1
  from unnest(array['a', 'b']) s;
insert into public.knowledge_concepts (id, user_id, name, name_key, needs_merge)
  select ('40000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    'מושג', 'מושג', false
  from unnest(array['a', 'b']) s;
insert into public.document_facts (document_id, user_id, section_id, page, kind, concept_name, concept_id,
    statement, quote, verified)
  select ('30000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    ('50000000-0000-4000-8000-00000000000' || s)::uuid, 1, 'fact', 'מושג',
    ('40000000-0000-4000-8000-00000000000' || s)::uuid, 'עובדה', 'עובדה', true
  from unnest(array['a', 'b']) s;

-- ---------- Planning ----------
select public.save_lesson_plan('00000000-0000-4000-8000-00000000000a',
  '[{"id": "own-chapter", "title": "פרק שלי"}]',
  '[{"id": "own-lesson", "chapter_id": "own-chapter", "title": "שיעור שלי"}]',
  '[{"concept_id": "40000000-0000-4000-8000-00000000000a", "lesson_id": "own-lesson"},
    {"concept_id": "40000000-0000-4000-8000-00000000000b", "lesson_id": "own-lesson"}]');
select results_eq('select concept_id::text from public.lesson_concepts',
  array['40000000-0000-4000-8000-00000000000a'], 'another student''s concept is not placed');
select public.save_lesson_plan('00000000-0000-4000-8000-00000000000b', '[]',
  '[{"id": "stolen", "chapter_id": "own-chapter", "title": "שיעור בפרק של אחר"}]',
  '[{"concept_id": "40000000-0000-4000-8000-00000000000b", "lesson_id": "own-lesson"}]');
select is_empty('select 1 from public.lessons where id = ''stolen''', 'no lesson joins another student''s chapter');
select is((select count(*)::int from public.lesson_concepts), 1, 'and no concept joins their lesson');
select public.save_lesson_plan('00000000-0000-4000-8000-00000000000b', '[]', '[]',
  '[{"concept_id": "40000000-0000-4000-8000-00000000000b", "lesson_id": "rule-of-law-3"}]');

-- ---------- Claiming ----------
insert into public.lesson_contents (user_id, lesson_id) values
  ('00000000-0000-4000-8000-00000000000a', 'own-lesson'),
  ('00000000-0000-4000-8000-00000000000a', 'rule-of-law-1');
create temp table claimed as select * from public.claim_lesson(60);
select is((select status from claimed), 'writing', 'a waiting lesson is claimed');
select is_empty('select * from public.claim_lesson(60)', 'one lesson at a time for each student');
update public.lesson_contents set lease_until = now() - interval '1 second' where lease_id is not null;
update public.lesson_contents set status = 'failed' where lease_id is null;
select is((select attempts::int from public.claim_lesson(60)), 1, 'a lesson whose runner died is claimed again, and counted');

-- ---------- Outdated texts ----------
update public.lesson_contents c set status = 'ready', lease_id = null, lease_until = null,
    source_key = (select source_key from public.lesson_sources s where s.lesson_id = 'own-lesson'),
    content = '{"quiz": [{"correctIndex": 1}, {"correctIndex": 0}]}'
  where lesson_id = 'own-lesson';
select is(public.queue_outdated_lessons('00000000-0000-4000-8000-00000000000a'), 0, 'an up to date lesson is left alone');
insert into public.document_facts (document_id, user_id, section_id, page, kind, concept_name, concept_id,
    statement, quote, verified)
  values ('30000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000a',
    '50000000-0000-4000-8000-00000000000a', 1, 'fact', 'מושג', '40000000-0000-4000-8000-00000000000a',
    'חדש', 'חדש', true);
select is(public.queue_outdated_lessons('00000000-0000-4000-8000-00000000000a'), 1, 'new material asks for a new text');
select isnt((select content from public.lesson_contents where lesson_id = 'own-lesson'), null,
  'and the old text stays until then');

insert into public.lesson_questions (user_id, lesson_id, block_id, kind, question, answer)
  values ('00000000-0000-4000-8000-00000000000a', 'own-lesson', 'p-1', 'question', 'שאלה', 'תשובה');

-- ---------- Dan ----------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;
select is_empty('select 1 from public.' || t || ' where user_id <> ''00000000-0000-4000-8000-00000000000b''',
  'Dan sees nothing of Noa in ' || t)
  from unnest(array['lesson_concepts', 'lesson_contents', 'lesson_marks', 'lesson_questions', 'lesson_sources']) t;
select is_empty('select 1 from public.lessons where id = ''own-lesson''', 'Dan does not see Noa''s private lesson');
select throws_ok($$insert into public.lesson_marks (user_id, lesson_id, kind, block_id, text)
  values ('00000000-0000-4000-8000-00000000000b', 'own-lesson', 'bookmark', 'p-1', 'א')$$, '42501', null,
  'and cannot mark it');
select throws_ok($$insert into public.lesson_marks (user_id, lesson_id, kind, block_id, text)
  values ('00000000-0000-4000-8000-00000000000a', 'rule-of-law-3', 'bookmark', 'p-1', 'א')$$, '42501', null,
  'or add marks in Noa''s name');
select throws_ok($$select public.record_lesson_check('own-lesson', array[1, 0])$$, '23503', null,
  'or take the check of her lesson');

-- ---------- Noa ----------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select lives_ok($$insert into public.lesson_marks (user_id, lesson_id, kind, block_id, text)
  values ('00000000-0000-4000-8000-00000000000a', 'own-lesson', 'highlight', 'p-1', 'א')$$, 'Noa marks her lesson');
select is(public.record_lesson_check('own-lesson', array[1, 0]), 100, 'the check is graded from the lesson');
select is(public.record_lesson_check('own-lesson', array[1, 1]), 50, 'a second try gets its own score');
select is((select check_score::int from public.learning_progress where lesson_id = 'own-lesson'), 100, 'the best score is kept');
select is((select status from public.learning_progress where lesson_id = 'own-lesson'), 'in_progress',
  'the check does not complete the lesson');
select throws_ok($$select public.record_lesson_check('own-lesson', array[1])$$, '22023', null, 'every question needs an answer');
select throws_ok($$update public.learning_progress set check_score = 100$$, '42501', null, 'Noa cannot write her own score');
select throws_ok($$update public.lesson_contents set status = 'ready'$$, '42501', null, 'or edit a lesson');
select throws_ok($$insert into public.lesson_questions (user_id, lesson_id, block_id, kind, question, answer)
  values ('00000000-0000-4000-8000-00000000000a', 'own-lesson', 'p-1', 'question', 'א', 'א')$$, '42501', null,
  'or write an answer of the AI');
select throws_ok('select public.' || f, '42501', null, 'students cannot run ' || f)
  from unnest(array['claim_lesson(60)', 'queue_outdated_lessons(gen_random_uuid())',
    'save_lesson_plan(gen_random_uuid(), ''[]'', ''[]'', ''[]'')']) f;
select lives_ok('delete from public.lesson_marks', 'Noa removes her marks');
reset role;

delete from public.uploaded_documents where user_id = '00000000-0000-4000-8000-00000000000a';
select is_empty('select 1 from public.lesson_sources where user_id = ''00000000-0000-4000-8000-00000000000a''',
  'without documents a lesson has no material');

-- ---------- Films ----------
delete from public.lesson_films;
insert into public.lesson_films (user_id, lesson_key, parts) values
  (null, 'shared', '[]'),
  ('00000000-0000-4000-8000-00000000000a', 'own-a', '[]'),
  ('00000000-0000-4000-8000-00000000000b', 'own-b', '[]');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}';
select results_eq('select lesson_key from public.lesson_films order by 1', array['own-a', 'shared'],
  'a student sees their own films and the shared ones');
select throws_ok('insert into public.lesson_films (user_id, lesson_key, parts) values (null, ''x'', ''[]'')',
  '42501', null, 'only the server adds films');
reset role;

select * from finish();
rollback;
