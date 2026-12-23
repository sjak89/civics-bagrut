-- The tutor: the search index, its privacy and the daily limit.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');
insert into public.uploaded_documents
    (id, user_id, file_name, mime_type, size_bytes, storage_path, uploaded_at, status)
  select ('30000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    'א.txt', 'text/plain', 10,
    '00000000-0000-4000-8000-00000000000' || s || '/30000000-0000-4000-8000-00000000000' || s || '.txt',
    now(), 'completed'
  from unnest(array['a', 'b']) s;
insert into public.document_pages (document_id, user_id, number, label, text, method, vision)
  select ('30000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    n, 'page', repeat('מילה ', case n when 1 then 20 else 600 end), 'native', 'none'
  from unnest(array['a', 'b']) s, generate_series(1, 2) n;
insert into public.knowledge_concepts (id, user_id, name, name_key, needs_merge)
  select ('40000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid,
    'פלורליזם', 'פלורליזם', false
  from unnest(array['a', 'b']) s;
insert into public.knowledge_statements (user_id, concept_id, position, origin, kind, text)
  select ('00000000-0000-4000-8000-00000000000' || s)::uuid, ('40000000-0000-4000-8000-00000000000' || s)::uuid,
    1, o, null, 'משפט ' || o
  from unnest(array['a', 'b']) s, unnest(array['source', 'ai', 'missing']) o;

-- ---------- The index ----------
select is(public.refresh_search_chunks('00000000-0000-4000-8000-00000000000a'), 5,
  'one concept, a short page, and a long page in three pieces');
select is((select content from public.search_chunks where kind = 'concept'), 'משפט source',
  'what the AI added is not searched as material');
select is((select max(char_length(content)) from public.search_chunks), 1400, 'long pages are cut');

select public.save_chunk_embeddings((select jsonb_agg(jsonb_build_object(
    'id', id, 'hash', content_hash, 'embedding', '[1' || repeat(',0', 767) || ']')) from public.search_chunks));
select is(public.refresh_search_chunks('00000000-0000-4000-8000-00000000000a'), 0,
  'texts that did not change keep their embeddings');
update public.knowledge_statements set text = 'ניסוח חדש' where origin = 'source';
select is(public.refresh_search_chunks('00000000-0000-4000-8000-00000000000a'), 1,
  'a changed concept needs a new one');
select public.save_chunk_embeddings((select jsonb_agg(jsonb_build_object(
    'id', id, 'hash', 'old', 'embedding', '[1' || repeat(',0', 767) || ']')) from public.search_chunks));
select is((select count(*)::int from public.search_chunks where embedding is null), 1,
  'an embedding of an older text is not saved');
select public.refresh_search_chunks('00000000-0000-4000-8000-00000000000b');

-- ---------- As a student ----------
insert into public.tutor_conversations (id, user_id, title)
  select ('60000000-0000-4000-8000-00000000000' || s)::uuid, ('00000000-0000-4000-8000-00000000000' || s)::uuid, 'שיחה'
  from unnest(array['a', 'b']) s;
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}';

select results_eq(
  $$ select distinct user_id::text from public.search_chunks $$,
  array['00000000-0000-4000-8000-00000000000a'], 'students see only their own index');
select results_eq(
  $$ select concept_id::text from public.search_study_material('מה זה פלורליזם?', array['פלורליזם']) where kind = 'concept' $$,
  array['40000000-0000-4000-8000-00000000000a'], 'a search by words finds only their own concept');
select is(
  (select round(similarity::numeric, 2) from public.search_study_material('x', '{}',
    ('[1' || repeat(',0', 767) || ']')::extensions.vector, 1, 1) where kind = 'passage'),
  1.00, 'a search by meaning works without any common word');
select throws_ok($$ select public.refresh_search_chunks('00000000-0000-4000-8000-00000000000b') $$, '42501');
select throws_ok($$ select public.count_tutor_question('00000000-0000-4000-8000-00000000000a', 9) $$, '42501');
select throws_ok(
  $$ insert into public.tutor_messages (conversation_id, user_id, role, text) values
     ('60000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000a', 'tutor', 'x') $$,
  '42501', null, 'only the server writes messages');
select throws_ok(
  $$ update public.tutor_conversations set updated_at = now() $$, '42501', null, 'only the title can change');
update public.tutor_conversations set title = 'חדש';
delete from public.tutor_conversations where id = '60000000-0000-4000-8000-00000000000b';
reset role;
select results_eq('select title from public.tutor_conversations order by id', array['חדש', 'שיחה'],
  'another student''s conversation is neither renamed nor deleted');

-- ---------- The daily limit ----------
select ok(public.count_tutor_question('00000000-0000-4000-8000-00000000000a', 2), 'first');
select ok(public.count_tutor_question('00000000-0000-4000-8000-00000000000a', 2), 'second');
select ok(not public.count_tutor_question('00000000-0000-4000-8000-00000000000a', 2), 'the third is refused');

-- ---------- Deleting ----------
delete from public.uploaded_documents where user_id = '00000000-0000-4000-8000-00000000000a';
select is_empty(
  $$ select 1 from public.search_chunks where kind = 'passage' and user_id = '00000000-0000-4000-8000-00000000000a' $$,
  'the passages of a deleted document are gone at once');

select * from finish();
rollback;
