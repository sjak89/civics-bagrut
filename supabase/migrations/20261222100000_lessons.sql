-- Lessons written from each student's own study material.
--
-- The shared chapters and lessons are the exam syllabus. Every concept of a student's knowledge
-- base is placed in one lesson: one from the syllabus, or a private lesson when none fits. The
-- text of a lesson is private to the student, also when the lesson itself is shared. That way
-- progress stays with the lesson when the material, and with it the text, changes.

-- Placing concepts in lessons is the last step of processing a document.
alter table public.document_processing_jobs drop constraint document_processing_jobs_step_check;
alter table public.document_processing_jobs add constraint document_processing_jobs_step_check
  check (step in ('extract', 'read', 'analyze', 'describe', 'merge', 'plan'));

create table public.lesson_concepts (
  user_id uuid not null,
  concept_id uuid not null,
  lesson_id text not null references public.lessons (id) on delete cascade,
  position integer not null default 1,
  primary key (user_id, concept_id),
  foreign key (concept_id, user_id)
    references public.knowledge_concepts (id, user_id) on delete cascade
);
create index lesson_concepts_lesson_idx on public.lesson_concepts (lesson_id, user_id);
create index lesson_concepts_concept_idx on public.lesson_concepts (concept_id, user_id);

create table public.lesson_contents (
  user_id uuid not null references public.users (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  -- waiting: a runner should write it. ready: `content` is up to date with `source_key`.
  status text not null default 'waiting' check (status in ('waiting', 'writing', 'ready', 'failed')),
  -- The last finished text. It stays readable while a new one is being written.
  content jsonb,
  -- Which facts `content` was written from.
  source_key text,
  -- Parts of the text that is being written, so that a stopped run continues.
  draft jsonb,
  last_error text,
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  written_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_contents_lesson_idx on public.lesson_contents (lesson_id);
create index lesson_contents_open_idx on public.lesson_contents (next_attempt_at)
  where status in ('waiting', 'writing');

-- Bookmarked and highlighted places. The words are kept, so nothing is lost when the lesson is
-- rewritten and the place is gone.
create table public.lesson_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  kind text not null check (kind in ('bookmark', 'highlight')),
  block_id text not null check (block_id ~ '^[a-z0-9-]{1,40}$'),
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now(),
  unique (user_id, lesson_id, kind, block_id, text)
);
create index lesson_marks_lesson_idx on public.lesson_marks (lesson_id);

-- What the student asked about a paragraph, and what the AI answered.
create table public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  block_id text not null,
  kind text not null check (kind in ('question', 'simpler', 'example')),
  question text not null check (char_length(question) between 1 and 1000),
  answer text not null check (char_length(answer) > 0),
  -- The facts from the documents that the answer rests on. Empty: only the AI's own knowledge.
  fact_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index lesson_questions_user_idx on public.lesson_questions (user_id, created_at desc);
create index lesson_questions_lesson_idx on public.lesson_questions (lesson_id, user_id);

alter table public.learning_progress
  -- The paragraph the student stopped at. `last_position` is the same place in percent.
  add column last_block text check (last_block ~ '^[a-z0-9-]{1,40}$'),
  -- The best result of the check at the end of the lesson. Written only by record_lesson_check.
  add column check_score smallint check (check_score between 0 and 100);
grant insert (last_block), update (last_block) on public.learning_progress to authenticated;

create trigger lesson_contents_updated_at before update on public.lesson_contents
  for each row execute function private.set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array['lesson_concepts', 'lesson_contents', 'lesson_marks', 'lesson_questions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

create policy "Students add their own marks" on public.lesson_marks
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.lessons l where l.id = lesson_id)
  );
create policy "Students remove their own marks" on public.lesson_marks
  for delete to authenticated using (user_id = (select auth.uid()));
grant insert (user_id, lesson_id, kind, block_id, text), delete on public.lesson_marks to authenticated;

-- One row per lesson that the student has material for. `source_key` changes whenever a fact is
-- added to or removed from the lesson's concepts, which is how an outdated text is recognised.
create view public.lesson_sources with (security_invoker = true) as
  select lc.user_id, lc.lesson_id,
         count(distinct lc.concept_id)::int as concept_count,
         count(distinct f.document_id)::int as document_count,
         md5(string_agg(f.id::text, ',' order by f.id)) as source_key,
         bool_or(c.needs_merge) as is_changing
    from public.lesson_concepts lc
    join public.knowledge_concepts c on c.id = lc.concept_id
    join public.document_facts f on f.concept_id = lc.concept_id and f.user_id = lc.user_id
   group by lc.user_id, lc.lesson_id;
grant select on public.lesson_sources to authenticated, service_role;

-- ---------- For the student ----------

-- Grades the check at the end of a lesson from the stored lesson, so that a client cannot send
-- its own score. Returns the score, and keeps the best one.
create function public.record_lesson_check(p_lesson_id text, p_answers integer[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  student uuid := (select auth.uid());
  v_quiz jsonb;
  v_score integer;
begin
  if student is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select content -> 'quiz' into v_quiz from public.lesson_contents
    where user_id = student and lesson_id = p_lesson_id and content is not null;
  if v_quiz is null or jsonb_array_length(v_quiz) = 0 then
    raise exception 'unknown lesson' using errcode = '23503';
  end if;
  if coalesce(cardinality(p_answers), 0) <> jsonb_array_length(v_quiz) then
    raise exception 'wrong number of answers' using errcode = '22023';
  end if;
  select round(100.0 * count(*) filter (where (q.value ->> 'correctIndex')::int = p_answers[q.ordinality::int])
               / count(*))
    into v_score from jsonb_array_elements(v_quiz) with ordinality q;
  insert into public.learning_progress as p (user_id, lesson_id, check_score)
    values (student, p_lesson_id, v_score)
    on conflict (user_id, lesson_id) do update
      set check_score = greatest(coalesce(p.check_score, 0), excluded.check_score);
  return v_score;
end;
$$;
revoke execute on function public.record_lesson_check(text, integer[]) from public, anon;
grant execute on function public.record_lesson_check(text, integer[]) to authenticated;

-- ---------- For the background runner (service_role only) ----------

-- Saves where concepts belong, and creates the chapters and lessons that are new.
-- p_chapters: [{"id", "title"}]
-- p_lessons:  [{"id", "chapter_id", "title"}]
-- p_concepts: [{"concept_id", "lesson_id"}], in teaching order.
create function public.save_lesson_plan(
  p_user_id uuid, p_chapters jsonb, p_lessons jsonb, p_concepts jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.curriculum_chapters (id, owner_id, position, title, description)
    select c.id, p_user_id, c.n + coalesce((select max(position) from public.curriculum_chapters
        where owner_id = p_user_id), 0), left(c.title, 200), 'נושא מהחומרים שלך, מחוץ לרשימת הנושאים של הבגרות.'
    from (select v ->> 'id' as id, v ->> 'title' as title, n
          from jsonb_array_elements(p_chapters) with ordinality as e (v, n)) c;
  -- A lesson may only join a chapter that this student can see.
  insert into public.lessons (id, chapter_id, owner_id, position, title, estimated_minutes)
    select l.id, l.chapter_id, p_user_id, l.n + coalesce((select max(o.position) from public.lessons o
        where o.owner_id = p_user_id and o.chapter_id = l.chapter_id), 0), left(l.title, 200), 10
    from (select v ->> 'id' as id, v ->> 'chapter_id' as chapter_id, v ->> 'title' as title, n
          from jsonb_array_elements(p_lessons) with ordinality as e (v, n)) l
    join public.curriculum_chapters c on c.id = l.chapter_id
      and (c.owner_id is null or c.owner_id = p_user_id);
  insert into public.lesson_concepts (user_id, concept_id, lesson_id, position)
    select p_user_id, k.id, l.id, e.n
    from jsonb_array_elements(p_concepts) with ordinality as e (v, n)
    join public.knowledge_concepts k on k.id = (e.v ->> 'concept_id')::uuid and k.user_id = p_user_id
    join public.lessons l on l.id = e.v ->> 'lesson_id'
      and (l.owner_id is null or l.owner_id = p_user_id)
    on conflict (user_id, concept_id) do nothing;
end;
$$;

-- Hands one waiting lesson to a runner. One lesson at a time per student.
create function public.claim_lesson(p_lease_seconds integer)
returns setof public.lesson_contents
language plpgsql
set search_path = ''
as $$
declare
  v_row public.lesson_contents;
begin
  perform pg_advisory_xact_lock(hashtext('claim_lesson'));
  select c.* into v_row
    from public.lesson_contents c
    where c.status in ('waiting', 'writing')
      and c.next_attempt_at <= now()
      and (c.lease_until is null or c.lease_until < now())
      and not exists (
        select from public.lesson_contents other
        where other.user_id = c.user_id and other.lesson_id <> c.lesson_id
          and other.lease_until >= now()
      )
    order by c.content is not null, c.updated_at
    limit 1;
  if not found then
    return;
  end if;
  return query
    update public.lesson_contents set
      status = 'writing',
      -- A lease that ran out means that the previous runner died in the middle.
      attempts = attempts + (case when v_row.lease_until is null then 0 else 1 end),
      lease_id = gen_random_uuid(),
      lease_until = now() + make_interval(secs => p_lease_seconds)
      where user_id = v_row.user_id and lesson_id = v_row.lesson_id
      returning *;
end;
$$;

-- Asks for a new text for every lesson that was already written and whose material changed.
create function public.queue_outdated_lessons(p_user_id uuid)
returns integer
language sql
set search_path = ''
as $$
  with queued as (
    update public.lesson_contents c
      set status = 'waiting', attempts = 0, last_error = null, next_attempt_at = now()
      from public.lesson_sources s
      where c.user_id = p_user_id and s.user_id = p_user_id and s.lesson_id = c.lesson_id
        and c.status = 'ready' and c.source_key <> s.source_key
      returning 1
  )
  select count(*)::int from queued;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'save_lesson_plan(uuid, jsonb, jsonb, jsonb)', 'claim_lesson(integer)',
    'queue_outdated_lessons(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
