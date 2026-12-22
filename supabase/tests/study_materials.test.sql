-- The knowledge base: privacy, merging and what happens when a document is deleted.
-- Run with: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Leftovers of the browser tests would be counted. The rollback at the end brings them back.
delete from auth.users;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'noa@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'dan@test.local');

-- Noa has two documents. The first is still being sent.
insert into public.uploaded_documents (id, user_id, file_name, mime_type, size_bytes, storage_path)
  select id::uuid, '00000000-0000-4000-8000-00000000000a', name, 'text/plain', 10,
    '00000000-0000-4000-8000-00000000000a/' || id || '.txt'
  from (values ('30000000-0000-4000-8000-000000000001', 'א.txt'),
               ('30000000-0000-4000-8000-000000000002', 'ב.txt')) as d (id, name);
insert into public.document_processing_jobs (document_id, user_id)
  select id, user_id from public.uploaded_documents;

-- ---------- Claiming jobs ----------
select is_empty('select * from public.claim_document_job(60)', 'files that did not arrive are not claimed');
update public.uploaded_documents set uploaded_at = now();
create temp table claimed as select * from public.claim_document_job(60);
select is((select count(*)::int from claimed), 1, 'one job is claimed');
select is((select d.status from public.uploaded_documents d join claimed c on c.document_id = d.id),
  'processing', 'its document is marked as processing');
select is_empty('select * from public.claim_document_job(60)',
  'the same student''s second document waits for the first');
update public.document_processing_jobs set lease_until = now() - interval '1 second'
  where id = (select id from claimed);
update public.document_processing_jobs set created_at = now() + interval '1 second'
  where id <> (select id from claimed);
select is((select attempts::int from public.claim_document_job(60)), 1,
  'a job whose runner died is claimed again, and counted');

-- ---------- Facts and concepts ----------
insert into public.document_sections (id, document_id, user_id, position, text, page_start, page_end)
  values ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-00000000000a', 1, 'טקסט', 1, 1),
         ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-00000000000a', 1, 'טקסט', 1, 1);
create function pg_temp.fact(p_section text, p_concept text, p_statement text, p_verified boolean default true)
returns jsonb language sql as $$
  select jsonb_build_object('section_id', p_section, 'page', 1, 'kind', 'fact', 'concept_name', p_concept,
    'chapter_id', 'rule-of-law', 'statement', p_statement, 'quote', p_statement, 'important', true,
    'verified', p_verified)
$$;
select public.save_section_analysis(
  '[{"id": "50000000-0000-4000-8000-000000000001", "unclear": []}]',
  jsonb_build_array(
    pg_temp.fact('50000000-0000-4000-8000-000000000001', 'שלטון החוק', 'משותף'),
    pg_temp.fact('50000000-0000-4000-8000-000000000001', 'שלטון החוק', 'רק בראשון'),
    pg_temp.fact('50000000-0000-4000-8000-000000000001', 'חוקה', 'חוקה'),
    pg_temp.fact('50000000-0000-4000-8000-000000000001', 'שלטון החוק', 'לא אומת', false)))
  from generate_series(1, 2); -- Running twice must not double the facts.
select is((select count(*)::int from public.document_facts), 4, 'saving again replaces the facts');
select public.save_section_analysis(
  '[{"id": "50000000-0000-4000-8000-000000000002", "unclear": [{"page": 1, "note": "קטוע"}]}]',
  jsonb_build_array(
    pg_temp.fact('50000000-0000-4000-8000-000000000002', 'עקרון שלטון החוק', 'משותף')));
select isnt((select analyzed_at from public.document_sections
  where id = '50000000-0000-4000-8000-000000000002'), null, 'the section is marked as analysed');

select public.assign_document_concepts('30000000-0000-4000-8000-000000000001',
  '[{"from": "שלטון החוק", "name": "שלטון החוק", "key": "שלטון החוק"},
    {"from": "חוקה", "name": "חוקה", "key": "חוקה"}]');
select public.assign_document_concepts('30000000-0000-4000-8000-000000000002',
  '[{"from": "עקרון שלטון החוק", "name": "שלטון החוק", "key": "שלטון החוק"}]');
select is((select count(*)::int from public.knowledge_concepts), 2, 'matching names share a concept');
select is((select count(*)::int from public.document_facts where concept_id is null), 1,
  'an unverified fact joins no concept');

create temp table rule as select id from public.knowledge_concepts where name = 'שלטון החוק';
create temp table facts as select f.* from public.document_facts f join rule on rule.id = f.concept_id;

-- ---------- Saving a merge ----------
select is(public.save_concept_merge((select id from rule), array[gen_random_uuid()], '[]', '[]'), false,
  'a merge of other facts is refused');
select is(public.save_concept_merge((select id from rule), (select array_agg(id) from facts),
  jsonb_build_array(
    jsonb_build_object('origin', 'source', 'kind', 'fact', 'text', 'הכול יחד',
      'facts', (select jsonb_agg(id) from facts)),
    jsonb_build_object('origin', 'ai', 'kind', null, 'text', 'תוספת', 'facts', '[]'::jsonb)),
  jsonb_build_array(jsonb_build_object('description', 'סתירה', 'facts', (select jsonb_agg(id) from facts)))),
  true, 'a merge of the current facts is saved');
select is((select chapter_id from public.knowledge_concepts where id = (select id from rule)),
  'rule-of-law', 'the concept belongs to the chapter of its facts');
select is((select needs_merge from public.knowledge_concepts where id = (select id from rule)), false,
  'the concept is up to date');

-- ---------- Privacy ----------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;
select is_empty('select 1 from public.' || t, 'Dan sees nothing of Noa in ' || t)
  from unnest(array['document_pages', 'document_sections', 'document_facts', 'knowledge_concepts',
    'knowledge_statements', 'knowledge_statement_facts', 'knowledge_conflicts',
    'knowledge_conflict_facts']) as t;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select isnt_empty('select 1 from public.knowledge_statements', 'Noa sees her own knowledge base');
select throws_ok('update public.' || t || ' set user_id = user_id', '42501', null, 'Noa cannot edit ' || t)
  from unnest(array['document_pages', 'document_facts', 'knowledge_concepts', 'knowledge_statements']) as t;
select throws_ok('select public.' || f, '42501', null, 'students cannot run ' || f)
  from unnest(array['claim_document_job(60)', 'save_section_analysis(''[]'', ''[]'')',
    'assign_document_concepts(gen_random_uuid(), ''[]'')',
    'save_concept_merge(gen_random_uuid(), ''{}'', ''[]'', ''[]'')']) as f;

-- ---------- Deleting a document, as the student does ----------
delete from public.uploaded_documents where id = '30000000-0000-4000-8000-000000000001';
reset role;
select is((select array_agg(text) from public.knowledge_statements where origin = 'source'),
  array['משותף'], 'only what the other document says is left, in its own words');
select is((select count(*)::int from public.knowledge_statement_facts), 1, 'and it still has its source');
select is((select count(*)::int from public.knowledge_conflicts), 0, 'the conflict is gone');
select is((select array_agg(name) from public.knowledge_concepts), array['שלטון החוק'],
  'a concept that only the deleted document had is gone, and the shared one kept');
select is((select id from public.knowledge_concepts), (select id from rule), 'with the same id');
select is((select needs_merge from public.knowledge_concepts), true, 'and is waiting for a new merge');

delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.document_facts) + (select count(*)::int from public.knowledge_concepts),
  0, 'deleting the account removes everything');

select * from finish();
rollback;
