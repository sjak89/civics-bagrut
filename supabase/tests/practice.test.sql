-- Practice: what counts as a mistake or a weak topic, waiting grades, and the flashcards that
-- follow the student's documents.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

-- ---------- The shape of questions ----------
create function pg_temp.question(p_type text, p_extra jsonb) returns void language sql as $$
  insert into public.practice_questions (id, chapter_id, owner_id, question_type, difficulty, topic, prompt,
      options, correct_index, explanation, rubric, model_answer, answers, pairs)
    select gen_random_uuid()::text, 'democracy', '00000000-0000-4000-8000-00000000000a', p_type, 1,
      'נושא', coalesce(r.prompt, 'שאלה'), r.options, r.correct_index, r.explanation, r.rubric,
      r.model_answer, r.answers, r.pairs
    from jsonb_populate_record(null::public.practice_questions, p_extra) r
$$;
select lives_ok($$ select pg_temp.question('fill-blank', '{"prompt": "זה ____.", "answers": ["א"]}') $$, 'fill in');
select throws_ok($$ select pg_temp.question('fill-blank', '{"prompt": "בלי מקום", "answers": ["א"]}') $$, '23514');
select throws_ok($$ select pg_temp.question('fill-blank', '{"prompt": "זה ____."}') $$, '23514');
select lives_ok($$ select pg_temp.question('matching', '{"pairs": [{}, {}, {}]}') $$, 'matching');
select throws_ok($$ select pg_temp.question('matching', '{"pairs": [{}]}') $$, '23514');
select throws_ok($$ select pg_temp.question('matching', '{}') $$, '23514');
select throws_ok($$ select pg_temp.question('open', '{"rubric": [{}]}') $$, '23514');
select throws_ok($$ select pg_temp.question('multiple-choice', '{"options": ["א", "ב"], "explanation": "x"}') $$, '23514');
select is_empty($$ select 1 from public.practice_questions where question_type = 'open'
  and owner_id is null and (rubric -> 0 ->> 'points') is null $$, 'the first open questions got a rubric');

-- ---------- Results ----------
insert into public.practice_sessions (id, user_id, mode, total_items)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'mixed', 9);
create function pg_temp.answer(p_position int, p_question text, p_score int, p_minutes int)
returns void language sql as $$
  insert into public.student_answers
      (user_id, session_id, position, question_id, status, score, is_correct, answer_text, created_at)
    values ('00000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', p_position,
      p_question, case when p_score is null then 'waiting' else 'graded' end, p_score, p_score >= 70,
      'תשובה', now() + make_interval(mins => p_minutes))
$$;
select pg_temp.answer(0, 'mc-1', 0, 1);
select pg_temp.answer(1, 'mc-1', 0, 2);
select results_eq($$ select answers, wrong_answers, last_correct from public.question_results $$,
  $$ values (2, 2, false) $$, 'a repeated mistake is counted');
select pg_temp.answer(2, 'mc-1', 100, 3);
select results_eq($$ select answers, wrong_answers, last_correct from public.question_results $$,
  $$ values (3, 2, true) $$, 'a right answer repairs the mistake');
select results_eq($$ select recent_score, wrong_answers from public.topic_results $$,
  $$ values (33, 2) $$, 'the topic is still weak');
select pg_temp.answer(n, 'mc-1', 100, n + 1) from generate_series(3, 6) as n;
select results_eq($$ select recent_score, answers from public.topic_results $$,
  $$ values (100, 7) $$, 'only the last five answers decide whether it is weak');

-- ---------- Waiting answers ----------
select pg_temp.answer(7, 'op-1', null, 8);
select is_empty($$ select 1 from public.question_results where question_id = 'op-1' $$,
  'an answer without a grade is not a result');
select results_eq($$ select answered_items::int, correct_items::int, status from public.practice_sessions $$,
  $$ values (8, 5, 'in_progress') $$, 'it is counted as answered');
select throws_ok($$ update public.student_answers set status = 'graded' where position = 7 $$, '23514', null,
  'graded means that there is a score');
update public.student_answers set status = 'graded', score = 80, is_correct = true where position = 7;
update public.student_answers set status = 'graded', score = 80 where position = 7;
select results_eq($$ select correct_items::int, (select answers_correct from public.study_statistics)
  from public.practice_sessions $$, $$ values (6, 6) $$, 'its grade is counted once');
select pg_temp.answer(8, 'mc-1', 100, 9);
select is((select status from public.practice_sessions), 'completed', 'the round is complete');
select throws_ok($$ select pg_temp.answer(8, 'mc-1', 100, 9) $$, '23505', null,
  'one answer for each place in a round');

-- ---------- The daily limit ----------
select results_eq($$ select public.count_ai_use('00000000-0000-4000-8000-00000000000a', 'grading', 2)
  from generate_series(1, 3) $$, $$ values (true), (true), (false) $$, 'the third use is refused');
select is(public.count_ai_use('00000000-0000-4000-8000-00000000000b', 'grading', 2), true,
  'each student has a limit of their own');

-- ---------- Flashcards from the documents ----------
insert into public.uploaded_documents (id, user_id, file_name, mime_type, size_bytes, storage_path)
  values ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'א.txt',
    'text/plain', 10, '00000000-0000-4000-8000-00000000000a/30000000-0000-4000-8000-000000000001.txt');
insert into public.document_sections (id, document_id, user_id, position, text, page_start, page_end)
  values ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-00000000000a', 1, 'טקסט', 1, 1);
insert into public.knowledge_concepts (id, user_id, name, name_key, chapter_id) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'פלורליזם', 'פלורליזם', 'democracy'),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'סובלנות', 'סובלנות', 'democracy'),
  ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'חוקה', 'חוקה', 'democracy');
insert into public.lesson_concepts (user_id, concept_id, lesson_id)
  select user_id, id, 'democracy-1' from public.knowledge_concepts;
insert into public.document_facts
    (id, document_id, user_id, section_id, page, kind, concept_name, concept_id, statement, quote, verified)
  select f.id::uuid, '30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a',
    '50000000-0000-4000-8000-000000000001', 1, f.kind, 'x', f.concept::uuid, f.text, f.text, f.verified
  from (values
    ('70000000-0000-4000-8000-000000000001', 'definition', '60000000-0000-4000-8000-000000000001', 'הגדרה ראשונה', true),
    ('70000000-0000-4000-8000-000000000002', 'definition', '60000000-0000-4000-8000-000000000002', 'ממתינה', true),
    ('70000000-0000-4000-8000-000000000003', 'fact', '60000000-0000-4000-8000-000000000003', 'עובדה', true),
    ('70000000-0000-4000-8000-000000000004', 'definition', '60000000-0000-4000-8000-000000000003', 'לא אומתה', false)
  ) as f (id, kind, concept, text, verified);
insert into public.knowledge_statements (id, user_id, concept_id, position, origin, kind, text) values
  ('80000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a',
   '60000000-0000-4000-8000-000000000001', 1, 'source', 'definition', 'הגדרה ממוזגת'),
  ('80000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a',
   '60000000-0000-4000-8000-000000000001', 2, 'ai', 'definition', 'תוספת של ה־AI');
insert into public.knowledge_statement_facts (statement_id, fact_id, user_id) values
  ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-00000000000a');
select public.refresh_practice_material('00000000-0000-4000-8000-00000000000a') from generate_series(1, 2);
select results_eq(
  $$ select front, back, lesson_id, fact_ids from public.flashcards where owner_id is not null order by front $$,
  $$ values ('סובלנות', 'ממתינה', 'democracy-1', array['70000000-0000-4000-8000-000000000002'::uuid]),
            ('פלורליזם', 'הגדרה ממוזגת', 'democracy-1', array['70000000-0000-4000-8000-000000000001'::uuid]) $$,
  'cards come only from verified definitions in the documents');

update public.practice_questions set fact_ids = array['70000000-0000-4000-8000-000000000001'::uuid]
  where question_type = 'fill-blank' and owner_id is not null;
insert into public.flashcard_reviews (user_id, flashcard_id, last_rating, due_at)
  select owner_id, id, 'known', now() from public.flashcards where front = 'פלורליזם';
delete from public.uploaded_documents;
select public.refresh_practice_material('00000000-0000-4000-8000-00000000000a');
select is_empty($$ select 1 from public.flashcards where owner_id is not null and is_published $$,
  'cards of a deleted document are no longer offered');
select results_eq($$ select question_type from public.practice_questions
    where owner_id is not null and is_published $$, $$ values ('matching') $$,
  'nor are its questions; one without sources stays');

select * from finish();
rollback;
