-- The personal tutor: a semantic index of each student's study material, and their conversations.

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- What the tutor searches. concept: what all documents say about one concept, merged.
-- passage: a piece of one page in its original words, which also covers what the analysis left out.
create table public.search_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('concept', 'passage')),
  concept_id uuid,
  document_id uuid,
  page integer,
  part integer not null default 1,
  title text not null,
  content text not null,
  content_hash text not null,
  -- Null until the text was sent to the embedding model. Such a chunk is found by its words only.
  embedding extensions.vector(768),
  check ((kind = 'concept' and concept_id is not null and document_id is null)
    or (kind = 'passage' and concept_id is null and document_id is not null and page is not null)),
  unique nulls not distinct (user_id, concept_id, document_id, page, part),
  foreign key (concept_id, user_id)
    references public.knowledge_concepts (id, user_id) on delete cascade,
  foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade
);
create index search_chunks_concept_idx on public.search_chunks (concept_id);
create index search_chunks_document_idx on public.search_chunks (document_id);
-- A search reads all chunks of one student, a few hundred, so exact distances are fast enough.

create table public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  -- When the last message was added.
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index tutor_conversations_user_idx on public.tutor_conversations (user_id, updated_at desc);

create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null,
  -- The order in the conversation.
  number bigint generated always as identity,
  role text not null check (role in ('student', 'tutor')),
  text text not null check (char_length(text) between 1 and 20000),
  -- The quick action that a student's message came from.
  action text check (action in ('simpler', 'example', 'rephrase', 'exam', 'quiz', 'compare')),
  -- A tutor's answer: [{"kind", "text"}], with source numbers such as [1] inside the text.
  parts jsonb not null default '[]',
  -- What the numbers mean: [{"number", "factIds"}] or [{"number", "documentId", "page", "quote"}].
  sources jsonb not null default '[]',
  -- True when the student stopped the answer in the middle, or the connection was lost.
  stopped boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.tutor_conversations (id, user_id) on delete cascade
);
create index tutor_messages_conversation_idx on public.tutor_messages (conversation_id, number);
create index tutor_messages_user_idx on public.tutor_messages (user_id);

-- Counted apart from the messages, so that deleting a conversation does not reset the count.
create table public.tutor_usage (
  user_id uuid not null references public.users (id) on delete cascade,
  day date not null,
  questions integer not null default 0,
  primary key (user_id, day)
);

do $$
declare
  t text;
begin
  foreach t in array array['search_chunks', 'tutor_conversations', 'tutor_messages', 'tutor_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

-- Messages are written only by the server, so nobody can store an answer the tutor did not give.
create policy "Students rename their own conversations" on public.tutor_conversations
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students delete their own conversations" on public.tutor_conversations
  for delete to authenticated using (user_id = (select auth.uid()));
grant update (title), delete on public.tutor_conversations to authenticated;

-- Finds the chunks closest to a question, by meaning and by words, for each kind separately.
-- The two orders are combined by rank, because their scores are not comparable.
-- Runs with the rights of the caller, so Row Level Security limits it to the student's material.
create function public.search_study_material(
  p_question text, p_words text[], p_embedding extensions.vector(768) default null,
  p_concepts integer default 8, p_passages integer default 4
)
returns table (
  id uuid, kind text, concept_id uuid, document_id uuid, page integer, title text, content text,
  similarity double precision, word_score double precision
)
language sql
stable
set search_path = ''
as $$
  with scored as (
    select c.id, c.kind, c.concept_id, c.document_id, c.page, c.title, c.content,
      1 - (c.embedding operator(extensions.<=>) p_embedding) as similarity,
      greatest(
        case when c.kind = 'concept' then extensions.word_similarity(c.title, p_question) else 0 end,
        0.8 * (select count(*) from unnest(p_words) w
                where strpos(c.title || ' ' || c.content, w) > 0)::double precision
          / greatest(cardinality(p_words), 1)
      )::double precision as word_score
    from public.search_chunks c
    where c.user_id = (select auth.uid())
  ), ranked as (
    select s.*,
      row_number() over (partition by s.kind order by s.similarity desc nulls last, s.id) as by_meaning,
      row_number() over (partition by s.kind order by s.word_score desc, s.id) as by_words
    from scored s
  ), combined as (
    select r.*, row_number() over (partition by r.kind order by
      (case when r.similarity is null then 0 else 1.0 / (20 + r.by_meaning) end)
      + (case when r.word_score > 0 then 0.6 / (20 + r.by_words) else 0 end) desc, r.id) as place
    from ranked r
    where r.similarity is not null or r.word_score > 0
  )
  select c.id, c.kind, c.concept_id, c.document_id, c.page, c.title, c.content,
      c.similarity, c.word_score
    from combined c
    where c.place <= case c.kind when 'concept' then p_concepts else p_passages end
    order by c.kind, c.place;
$$;
revoke execute on function public.search_study_material(text, text[], extensions.vector, integer, integer)
  from public, anon;
grant execute on function public.search_study_material(text, text[], extensions.vector, integer, integer)
  to authenticated;

-- ---------- For the server (service_role only) ----------

-- Brings the chunks of a student in line with their documents. A chunk whose text did not change
-- keeps its embedding. Returns how many chunks still need one.
create function public.refresh_search_chunks(p_user_id uuid)
returns integer
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('refresh_search_chunks'), hashtext(p_user_id::text));
  create temp table if not exists wanted_chunks (
    kind text, concept_id uuid, document_id uuid, page integer, part integer, title text, content text
  ) on commit drop;
  truncate pg_temp.wanted_chunks;

  insert into pg_temp.wanted_chunks
    select 'concept', c.id, null, null, 1, c.name, left(string_agg(t.text, E'\n' order by t.place, t.text), 6000)
    from public.knowledge_concepts c
    join (
      select s.concept_id, s.position as place, s.text
        from public.knowledge_statements s where s.user_id = p_user_id and s.origin = 'source'
      union all
      -- Facts that are still waiting to be merged, in their own words.
      select f.concept_id, 100000, f.statement
        from public.document_facts f
        where f.user_id = p_user_id and f.concept_id is not null and not exists (
          select from public.knowledge_statement_facts sf where sf.fact_id = f.id)
    ) t on t.concept_id = c.id
    where c.user_id = p_user_id
    group by c.id, c.name;

  -- Long pages are cut into pieces that overlap a little, so no sentence is lost at a cut.
  insert into pg_temp.wanted_chunks
    select 'passage', null, p.document_id, p.number, n, coalesce(d.title, d.file_name),
      substr(p.text, 1 + (n - 1) * 1250, 1400)
    from public.document_pages p
    join public.uploaded_documents d on d.id = p.document_id
    cross join lateral generate_series(
      1, greatest(1, ceil((char_length(p.text) - 150) / 1250.0)::int)) n
    where p.user_id = p_user_id and d.status in ('completed', 'needs_review')
      and char_length(btrim(p.text)) >= 40;

  delete from public.search_chunks c
    where c.user_id = p_user_id and not exists (
      select from pg_temp.wanted_chunks w
      where w.concept_id is not distinct from c.concept_id
        and w.document_id is not distinct from c.document_id
        and w.page is not distinct from c.page and w.part = c.part);
  insert into public.search_chunks as c
      (user_id, kind, concept_id, document_id, page, part, title, content, content_hash)
    select p_user_id, w.kind, w.concept_id, w.document_id, w.page, w.part, w.title, w.content,
      md5(w.title || E'\n' || w.content)
    from pg_temp.wanted_chunks w
    on conflict (user_id, concept_id, document_id, page, part) do update
      set title = excluded.title, content = excluded.content,
        content_hash = excluded.content_hash, embedding = null
      where c.content_hash <> excluded.content_hash;

  return (select count(*)::int from public.search_chunks
    where user_id = p_user_id and embedding is null);
end;
$$;

-- p_rows: [{"id", "hash", "embedding"}]. A chunk that changed in the meantime is skipped.
create function public.save_chunk_embeddings(p_rows jsonb)
returns void
language sql
set search_path = ''
as $$
  update public.search_chunks c
    set embedding = (r ->> 'embedding')::extensions.vector(768)
    from jsonb_array_elements(p_rows) r
    where c.id = (r ->> 'id')::uuid and c.content_hash = r ->> 'hash';
$$;

-- Counts one more question for today. False, and nothing is counted, when the limit is reached.
create function public.count_tutor_question(p_user_id uuid, p_limit integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.tutor_usage as u (user_id, day, questions)
    values (p_user_id, (now() at time zone 'Asia/Jerusalem')::date, 1)
    on conflict (user_id, day) do update set questions = u.questions + 1
      where u.questions < p_limit;
  return found;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'refresh_search_chunks(uuid)', 'save_chunk_embeddings(jsonb)',
    'count_tutor_question(uuid, integer)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
