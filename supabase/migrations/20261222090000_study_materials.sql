-- Study-material analysis: what was read from each document, the facts found in it with
-- their source, and one knowledge base per student that combines all of their documents.
-- Students can read their own rows. Only the server (service_role) writes them.

alter table public.uploaded_documents
  -- Null while the browser is still sending the file.
  add column uploaded_at timestamptz,
  add column content_hash text,
  add column title text,
  add column summary text,
  add column language text check (language in ('he', 'ar', 'en', 'ru', 'mixed', 'unknown')),
  add column page_count integer check (page_count > 0),
  -- The document's own chapters: [{"title", "pageStart", "pageEnd"}].
  add column outline jsonb not null default '[]';
create index uploaded_documents_hash_idx on public.uploaded_documents (user_id, content_hash);

alter table public.document_processing_jobs
  add column step text not null default 'extract'
    check (step in ('extract', 'read', 'analyze', 'describe', 'merge')),
  add column progress smallint not null default 0 check (progress between 0 and 100),
  -- Whether the student is offered another try after a failure.
  add column can_retry boolean not null default true,
  add column next_attempt_at timestamptz not null default now(),
  -- A runner owns the job until this time, and extends it while it works.
  add column lease_id uuid,
  add column lease_until timestamptz;

create table public.document_pages (
  document_id uuid not null,
  user_id uuid not null,
  number integer not null check (number > 0),
  label text not null check (label in ('page', 'slide', 'part')),
  text text not null,
  method text not null check (method in ('native', 'ocr', 'repaired')),
  -- The image work this page needed, and whether it is finished.
  vision text not null check (vision in ('none', 'ocr', 'check')),
  vision_done boolean not null default false,
  -- What the student should look at, in Hebrew.
  issue text,
  primary key (document_id, number),
  foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade
);
create index document_pages_user_idx on public.document_pages (user_id);

create table public.document_sections (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null,
  position integer not null check (position > 0),
  title text,
  text text not null,
  page_start integer not null,
  page_end integer not null,
  -- Passages the AI could not understand: [{"page", "note"}].
  unclear jsonb not null default '[]',
  analyzed_at timestamptz,
  unique (document_id, position),
  unique (id, user_id),
  foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade
);
create index document_sections_user_idx on public.document_sections (user_id);

create table public.knowledge_concepts (
  -- Stays the same when documents are added, so progress can point at it.
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  -- The name without punctuation and spacing differences.
  name_key text not null,
  chapter_id text references public.curriculum_chapters (id) on delete set null,
  -- True when facts were added or removed since the last merge.
  needs_merge boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (id, user_id)
);
create index knowledge_concepts_chapter_idx on public.knowledge_concepts (chapter_id);

create table public.document_facts (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null,
  section_id uuid not null,
  page integer not null,
  kind text not null check (kind in ('definition', 'explanation', 'example', 'fact')),
  concept_name text not null,
  concept_id uuid,
  chapter_id text references public.curriculum_chapters (id) on delete set null,
  statement text not null,
  -- The words of the document that the statement rests on.
  quote text not null,
  important boolean not null default false,
  -- False when the quote was not found in the document. Such facts are never merged.
  verified boolean not null,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade,
  foreign key (section_id, user_id)
    references public.document_sections (id, user_id) on delete cascade,
  foreign key (concept_id, user_id)
    references public.knowledge_concepts (id, user_id) on delete set null (concept_id)
);
create index document_facts_document_idx on public.document_facts (document_id);
create index document_facts_section_idx on public.document_facts (section_id);
create index document_facts_concept_idx on public.document_facts (concept_id);
create index document_facts_user_idx on public.document_facts (user_id);
create index document_facts_chapter_idx on public.document_facts (chapter_id);

create table public.knowledge_statements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  concept_id uuid not null,
  position integer not null,
  -- source: from the student's documents. ai: added by the AI. missing: a gap in the documents.
  origin text not null check (origin in ('source', 'ai', 'missing')),
  kind text check (kind in ('definition', 'explanation', 'example', 'fact')),
  text text not null check (char_length(text) > 0),
  unique (id, user_id),
  foreign key (concept_id, user_id)
    references public.knowledge_concepts (id, user_id) on delete cascade
);
create index knowledge_statements_concept_idx on public.knowledge_statements (concept_id, position);
create index knowledge_statements_user_idx on public.knowledge_statements (user_id);

create table public.knowledge_statement_facts (
  statement_id uuid not null,
  fact_id uuid not null,
  user_id uuid not null,
  primary key (statement_id, fact_id, user_id),
  foreign key (statement_id, user_id)
    references public.knowledge_statements (id, user_id) on delete cascade,
  foreign key (fact_id, user_id) references public.document_facts (id, user_id) on delete cascade
);
create index knowledge_statement_facts_fact_idx on public.knowledge_statement_facts (fact_id);
create index knowledge_statement_facts_user_idx on public.knowledge_statement_facts (user_id);

create table public.knowledge_conflicts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  concept_id uuid not null,
  description text not null check (char_length(description) > 0),
  unique (id, user_id),
  foreign key (concept_id, user_id)
    references public.knowledge_concepts (id, user_id) on delete cascade
);
create index knowledge_conflicts_concept_idx on public.knowledge_conflicts (concept_id);
create index knowledge_conflicts_user_idx on public.knowledge_conflicts (user_id);

create table public.knowledge_conflict_facts (
  conflict_id uuid not null,
  fact_id uuid not null,
  user_id uuid not null,
  primary key (conflict_id, fact_id, user_id),
  foreign key (conflict_id, user_id)
    references public.knowledge_conflicts (id, user_id) on delete cascade,
  foreign key (fact_id, user_id) references public.document_facts (id, user_id) on delete cascade
);
create index knowledge_conflict_facts_fact_idx on public.knowledge_conflict_facts (fact_id);
create index knowledge_conflict_facts_user_idx on public.knowledge_conflict_facts (user_id);

create trigger knowledge_concepts_updated_at before update on public.knowledge_concepts
  for each row execute function private.set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array[
    'document_pages', 'document_sections', 'document_facts', 'knowledge_concepts',
    'knowledge_statements', 'knowledge_statement_facts', 'knowledge_conflicts',
    'knowledge_conflict_facts'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

-- Removing a document must not remove what other documents say. Statements that rest on it
-- are replaced by the original wording of the facts that remain, until the next merge.
create function private.detach_document_knowledge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_concepts uuid[];
  v_statements uuid[];
begin
  -- The whole account is being deleted, and everything goes with it.
  if not exists (select from public.users where id = old.user_id) then
    return old;
  end if;

  select coalesce(array_agg(distinct concept_id), '{}') into v_concepts
    from public.document_facts where document_id = old.id and concept_id is not null;
  select coalesce(array_agg(distinct sf.statement_id), '{}') into v_statements
    from public.knowledge_statement_facts sf
    join public.document_facts f on f.id = sf.fact_id
    where f.document_id = old.id;

  with orphans as (
    select distinct f.id, f.user_id, f.concept_id, f.kind, f.statement, gen_random_uuid() as statement_id
    from public.document_facts f
    join public.knowledge_statement_facts sf on sf.fact_id = f.id
    where sf.statement_id = any (v_statements)
      and f.document_id <> old.id
      and f.concept_id is not null
      and not exists (
        select from public.knowledge_statement_facts other
        where other.fact_id = f.id and other.statement_id <> all (v_statements)
      )
  ), one_each as (
    select distinct on (id) * from orphans
  ), added as (
    insert into public.knowledge_statements (id, user_id, concept_id, position, origin, kind, text)
    select statement_id, user_id, concept_id, 1000 + row_number() over (order by id), 'source', kind, statement
    from one_each
    returning id
  )
  insert into public.knowledge_statement_facts (statement_id, fact_id, user_id)
  select o.statement_id, o.id, o.user_id from one_each o join added a on a.id = o.statement_id;

  delete from public.knowledge_statements where id = any (v_statements);
  delete from public.knowledge_conflicts c
    using public.knowledge_conflict_facts cf, public.document_facts f
    where cf.conflict_id = c.id and f.id = cf.fact_id and f.document_id = old.id;

  delete from public.knowledge_concepts c
    where c.id = any (v_concepts) and not exists (
      select from public.document_facts f where f.concept_id = c.id and f.document_id <> old.id
    );
  update public.knowledge_concepts set needs_merge = true where id = any (v_concepts);
  return old;
end;
$$;
create trigger uploaded_documents_detach before delete on public.uploaded_documents
  for each row execute function private.detach_document_knowledge();

-- ---------- Functions for the background runner (service_role only) ----------

-- Hands one waiting job to a runner. A student's documents are processed one at a time,
-- because they all update the same knowledge base.
create function public.claim_document_job(p_lease_seconds integer)
returns setof public.document_processing_jobs
language plpgsql
set search_path = ''
as $$
declare
  v_job public.document_processing_jobs;
begin
  perform pg_advisory_xact_lock(hashtext('claim_document_job'));
  select j.* into v_job
    from public.document_processing_jobs j
    join public.uploaded_documents d on d.id = j.document_id
    where j.status in ('pending', 'processing')
      and d.uploaded_at is not null
      and j.next_attempt_at <= now()
      and (j.lease_until is null or j.lease_until < now())
      and not exists (
        select from public.document_processing_jobs other
        where other.user_id = j.user_id and other.id <> j.id and other.lease_until >= now()
      )
    order by j.created_at
    limit 1;
  if not found then
    return;
  end if;

  update public.document_processing_jobs set
    status = 'processing',
    started_at = coalesce(started_at, now()),
    -- A lease that ran out means that the previous runner died in the middle.
    attempts = attempts + (case when v_job.lease_until is null then 0 else 1 end),
    lease_id = gen_random_uuid(),
    lease_until = now() + make_interval(secs => p_lease_seconds)
    where id = v_job.id
    returning * into v_job;
  update public.uploaded_documents set status = 'processing'
    where id = v_job.document_id and status <> 'processing';
  return next v_job;
end;
$$;

-- Saves the facts of analysed sections and marks the sections as done, in one step.
-- p_sections: [{"id", "unclear"}], p_facts: rows of document_facts.
create function public.save_section_analysis(p_sections jsonb, p_facts jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.document_facts
    where section_id in (select (s ->> 'id')::uuid from jsonb_array_elements(p_sections) s);
  insert into public.document_facts (document_id, user_id, section_id, page, kind, concept_name,
      chapter_id, statement, quote, important, verified)
    select s.document_id, s.user_id, s.id, f.page, f.kind, f.concept_name,
      f.chapter_id, f.statement, f.quote, f.important, f.verified
    from jsonb_to_recordset(p_facts) as f (section_id uuid, page integer, kind text,
      concept_name text, chapter_id text, statement text, quote text, important boolean,
      verified boolean)
    join public.document_sections s on s.id = f.section_id;
  update public.document_sections d
    set analyzed_at = now(), unclear = s -> 'unclear'
    from jsonb_array_elements(p_sections) s
    where d.id = (s ->> 'id')::uuid;
end;
$$;

-- Connects a document's facts to concepts, creating the concepts that are new.
-- p_matches: [{"from", "name", "key"}], where "from" is the name used in the document.
create function public.assign_document_concepts(p_document_id uuid, p_matches jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select user_id into strict v_user from public.uploaded_documents where id = p_document_id;
  insert into public.knowledge_concepts (user_id, name, name_key)
    select distinct on (m.key) v_user, left(m.name, 200), m.key
    from jsonb_to_recordset(p_matches) as m ("from" text, name text, key text)
    on conflict (user_id, name_key) do nothing;
  with assigned as (
    update public.document_facts f set concept_id = c.id
    from jsonb_to_recordset(p_matches) as m ("from" text, name text, key text)
    join public.knowledge_concepts c on c.user_id = v_user and c.name_key = m.key
    where f.document_id = p_document_id and f.concept_name = m."from"
      and f.verified and f.concept_id is null
    returning f.concept_id
  )
  update public.knowledge_concepts set needs_merge = true
    where id in (select concept_id from assigned);
end;
$$;

-- Replaces the merged knowledge of one concept. Returns false, and changes nothing, when the
-- facts of the concept changed while the merge was being prepared.
-- p_statements: [{"origin", "kind", "text", "facts": [uuid]}], p_conflicts: [{"description", "facts"}].
create function public.save_concept_merge(
  p_concept_id uuid, p_fact_ids uuid[], p_statements jsonb, p_conflicts jsonb
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
  v_item jsonb;
  v_id uuid;
  v_position integer := 0;
begin
  select user_id into v_user from public.knowledge_concepts where id = p_concept_id for update;
  if v_user is null or exists (
    (select id from public.document_facts where concept_id = p_concept_id
      except select unnest(p_fact_ids))
    union all
    (select unnest(p_fact_ids)
      except select id from public.document_facts where concept_id = p_concept_id)
  ) then
    return false;
  end if;

  delete from public.knowledge_statements where concept_id = p_concept_id;
  delete from public.knowledge_conflicts where concept_id = p_concept_id;
  for v_item in select * from jsonb_array_elements(p_statements) loop
    v_position := v_position + 1;
    insert into public.knowledge_statements (user_id, concept_id, position, origin, kind, text)
      values (v_user, p_concept_id, v_position, v_item ->> 'origin', v_item ->> 'kind', v_item ->> 'text')
      returning id into v_id;
    insert into public.knowledge_statement_facts (statement_id, fact_id, user_id)
      select v_id, fact::uuid, v_user from jsonb_array_elements_text(v_item -> 'facts') fact;
  end loop;
  for v_item in select * from jsonb_array_elements(p_conflicts) loop
    insert into public.knowledge_conflicts (user_id, concept_id, description)
      values (v_user, p_concept_id, v_item ->> 'description')
      returning id into v_id;
    insert into public.knowledge_conflict_facts (conflict_id, fact_id, user_id)
      select v_id, fact::uuid, v_user from jsonb_array_elements_text(v_item -> 'facts') fact;
  end loop;

  update public.knowledge_concepts set
    needs_merge = false,
    chapter_id = (
      select mode() within group (order by chapter_id)
      from public.document_facts where concept_id = p_concept_id
    )
    where id = p_concept_id;
  return true;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'claim_document_job(integer)', 'save_section_analysis(jsonb, jsonb)',
    'assign_document_concepts(uuid, jsonb)', 'save_concept_merge(uuid, uuid[], jsonb, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
