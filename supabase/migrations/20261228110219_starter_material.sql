-- Every account starts with the same material, so that lessons and practice work before the
-- student uploads a file, and without a request to the AI.

-- ---------- The syllabus of questionnaire 34271 ----------

-- 34271 has no question about the elective cluster. The electoral system is part of its core,
-- and three topics of the core had no lesson of their own.
update public.lessons set chapter_id = 'democracy', position = 7 where id = 'elective-3';
update public.practice_questions set chapter_id = 'democracy' where lesson_id = 'elective-3';
update public.bagrut_questions set chapter_id = 'democracy' where lesson_id = 'elective-3';
update public.lessons set is_published = false where id in ('elective-1', 'elective-2', 'elective-4');
-- Private lessons of students stay visible.
update public.lessons set chapter_id = 'human-rights', position = position + 100
  where chapter_id = 'elective' and owner_id is not null;
update public.curriculum_chapters set is_published = false where id = 'elective';
insert into public.lessons (id, chapter_id, position, title, estimated_minutes) values
  ('democracy-6', 'democracy', 6, 'תפיסות דמוקרטיות', 6),
  ('human-rights-7', 'human-rights', 7, 'זכויות קבוצתיות', 5),
  ('human-rights-8', 'human-rights', 8, 'גלובליזציה', 5);

-- ---------- Lessons that come with the material ----------

alter table public.lesson_contents
  -- True until the AI writes the lesson anew. An upload touches many of these lessons at once, so
  -- they are rewritten only when the student asks for it.
  add column is_starter boolean not null default false;

create or replace function public.queue_outdated_lessons(p_user_id uuid)
returns integer
language sql
set search_path = ''
as $$
  with queued as (
    update public.lesson_contents c
      set status = 'waiting', attempts = 0, last_error = null, next_attempt_at = now()
      from public.lesson_sources s
      where c.user_id = p_user_id and s.user_id = p_user_id and s.lesson_id = c.lesson_id
        and c.status = 'ready' and c.source_key <> s.source_key and not c.is_starter
      returning 1
  )
  select count(*)::int from queued;
$$;

-- ---------- Adding the material (service_role only) ----------

-- Adds it to lessons for which the student has nothing yet. False when it was added before.
create function public.add_starter_material(p_user_id uuid, p_material jsonb)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_document uuid := (p_material -> 'document' ->> 'id')::uuid;
begin
  perform pg_advisory_xact_lock(hashtext('add_starter_material'), hashtext(p_user_id::text));
  if not exists (select from public.users where id = p_user_id) or exists (
    select from public.uploaded_documents
      where user_id = p_user_id and content_hash = p_material -> 'document' ->> 'content_hash'
  ) then
    return false;
  end if;

  create temp table if not exists starter_lessons (id text primary key) on commit drop;
  truncate pg_temp.starter_lessons;
  insert into pg_temp.starter_lessons
    select c ->> 'lesson_id' from jsonb_array_elements(p_material -> 'contents') c
    where not exists (select from public.lesson_concepts lc
      where lc.user_id = p_user_id and lc.lesson_id = c ->> 'lesson_id');

  insert into public.uploaded_documents (id, user_id, file_name, title, mime_type, size_bytes,
      storage_path, status, uploaded_at, content_hash, language, page_count)
    select d.id, p_user_id, d.file_name, d.title, 'text/plain', d.size_bytes, d.storage_path,
      'completed', now(), d.content_hash, 'he', jsonb_array_length(p_material -> 'pages')
    from jsonb_to_record(p_material -> 'document') as d (
      id uuid, file_name text, title text, size_bytes bigint, storage_path text, content_hash text);
  insert into public.document_pages (document_id, user_id, number, label, text, method, vision)
    select v_document, p_user_id, p.number, 'part', p.text, 'native', 'none'
    from jsonb_to_recordset(p_material -> 'pages') as p (number integer, text text);
  insert into public.document_sections (id, document_id, user_id, position, title, text,
      page_start, page_end, analyzed_at)
    select p.section_id, v_document, p_user_id, p.number, p.title, p.text, p.number, p.number, now()
    from jsonb_to_recordset(p_material -> 'pages')
      as p (section_id uuid, number integer, title text, text text);

  -- A concept that the student already has stays where it is.
  insert into public.knowledge_concepts (id, user_id, name, name_key, chapter_id, needs_merge)
    select c.id, p_user_id, c.name, c.name_key, c.chapter_id, false
    from jsonb_to_recordset(p_material -> 'concepts')
      as c (id uuid, name text, name_key text, chapter_id text, lesson_id text)
    join pg_temp.starter_lessons l on l.id = c.lesson_id
    on conflict (user_id, name_key) do nothing;
  insert into public.lesson_concepts (user_id, concept_id, lesson_id, position)
    select p_user_id, c.id, c.lesson_id, c.position
    from jsonb_to_recordset(p_material -> 'concepts')
      as c (id uuid, lesson_id text, position integer)
    join public.knowledge_concepts k on k.id = c.id and k.user_id = p_user_id;

  create temp table if not exists starter_facts (
    id uuid, statement_id uuid, concept_id uuid, section_id uuid, page integer, position integer,
    kind text, text text
  ) on commit drop;
  truncate pg_temp.starter_facts;
  insert into pg_temp.starter_facts
    select f.* from jsonb_to_recordset(p_material -> 'facts') as f (
      id uuid, statement_id uuid, concept_id uuid, section_id uuid, page integer,
      position integer, kind text, text text)
    join public.knowledge_concepts k on k.id = f.concept_id and k.user_id = p_user_id;
  insert into public.document_facts (id, document_id, user_id, section_id, page, kind,
      concept_name, concept_id, chapter_id, statement, quote, important, verified)
    select f.id, v_document, p_user_id, f.section_id, f.page, f.kind, k.name, k.id, k.chapter_id,
      f.text, f.text, f.kind = 'definition', true
    from pg_temp.starter_facts f join public.knowledge_concepts k on k.id = f.concept_id;
  insert into public.knowledge_statements (id, user_id, concept_id, position, origin, kind, text)
    select f.statement_id, p_user_id, f.concept_id, f.position, 'source', f.kind, f.text
    from pg_temp.starter_facts f;
  insert into public.knowledge_statement_facts (statement_id, fact_id, user_id)
    select f.statement_id, f.id, p_user_id from pg_temp.starter_facts f;

  insert into public.lesson_contents (user_id, lesson_id, status, content, source_key, written_at,
      is_starter)
    select p_user_id, c.lesson_id, 'ready', c.content, s.source_key, now(), true
    from jsonb_to_recordset(p_material -> 'contents') as c (lesson_id text, content jsonb)
    join pg_temp.starter_lessons l on l.id = c.lesson_id
    left join public.lesson_sources s on s.user_id = p_user_id and s.lesson_id = c.lesson_id
    on conflict (user_id, lesson_id) do nothing;

  -- Questions whose facts were all left out have nothing to rest on.
  insert into public.practice_questions (id, owner_id, chapter_id, lesson_id, question_type,
      difficulty, topic, prompt, options, correct_index, explanation, rubric, model_answer,
      answers, pairs, fact_ids)
    select q.id, p_user_id, q.chapter_id, q.lesson_id, q.question_type, q.difficulty, q.topic,
      q.prompt, q.options, q.correct_index, q.explanation, q.rubric, q.model_answer, q.answers,
      q.pairs, q.fact_ids
    from jsonb_to_recordset(p_material -> 'questions') as q (
      id text, chapter_id text, lesson_id text, question_type text, difficulty smallint,
      topic text, prompt text, options text[], correct_index smallint, explanation text,
      rubric jsonb, model_answer text, answers text[], pairs jsonb, fact_ids uuid[])
    where exists (select from pg_temp.starter_facts f where f.id = any (q.fact_ids));
  return true;
end;
$$;

-- The same text has the same embedding for every student, so it is copied and not asked for again.
-- Returns how many chunks still need one.
create function public.reuse_chunk_embeddings(p_user_id uuid)
returns integer
language plpgsql
set search_path = ''
as $$
begin
  update public.search_chunks c set embedding = o.embedding
    from (
      select distinct on (content_hash) content_hash, embedding
        from public.search_chunks
        where embedding is not null and content_hash in (
          select content_hash from public.search_chunks
            where user_id = p_user_id and embedding is null)
        order by content_hash
    ) o
    where c.user_id = p_user_id and c.embedding is null and c.content_hash = o.content_hash;
  return (select count(*)::int from public.search_chunks
    where user_id = p_user_id and embedding is null);
end;
$$;
create index search_chunks_hash_idx on public.search_chunks (content_hash);

do $$
declare
  f text;
begin
  foreach f in array array['add_starter_material(uuid, jsonb)', 'reuse_chunk_embeddings(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
