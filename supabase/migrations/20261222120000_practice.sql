-- The practice system: more exercise types, questions written from the student's own material,
-- saved rounds, grading by the server and spaced repetition for flashcards.

-- ---------- Questions ----------

alter table public.practice_questions
  drop constraint practice_questions_shape,
  drop constraint practice_questions_question_type_check,
  add constraint practice_questions_question_type_check
    check (question_type in ('multiple-choice', 'open', 'fill-blank', 'matching')),
  add column lesson_id text references public.lessons (id) on delete set null,
  add column knowledge_concept_id uuid references public.knowledge_concepts (id) on delete set null,
  -- The facts in the student's documents that the question rests on. Empty for shared questions.
  add column fact_ids uuid[] not null default '{}',
  -- An invented case that the question refers to.
  add column passage text,
  -- Open questions: [{"text", "points", "kind"}].
  add column rubric jsonb,
  -- Fill in the blank: the missing words, and other correct ways to write them.
  add column answers text[],
  -- Matching: [{"term", "definition"}].
  add column pairs jsonb;

-- The first questions had criteria without points, so each one is worth the same.
update public.practice_questions q
  set rubric = (
    select jsonb_agg(jsonb_build_object('text', c, 'points', 1, 'kind', 'knowledge') order by n)
    from unnest(q.criteria) with ordinality as e (c, n)
  )
  where q.question_type = 'open';

alter table public.practice_questions
  drop column criteria,
  add constraint practice_questions_shape check (
    case question_type
      when 'multiple-choice' then
        coalesce(cardinality(options), 0) between 2 and 6
        and correct_index is not null
        and correct_index between 0 and cardinality(options) - 1
        and explanation is not null
      when 'open' then
        rubric is not null and jsonb_typeof(rubric) = 'array'
        and jsonb_array_length(rubric) between 1 and 12 and model_answer is not null
      when 'fill-blank' then
        coalesce(cardinality(answers), 0) between 1 and 12 and strpos(prompt, '____') > 0
      else
        pairs is not null and jsonb_typeof(pairs) = 'array'
        and jsonb_array_length(pairs) between 3 and 8
    end
  );
create index practice_questions_lesson_idx on public.practice_questions (lesson_id);
create index practice_questions_knowledge_idx on public.practice_questions (knowledge_concept_id);

alter table public.flashcards
  add column lesson_id text references public.lessons (id) on delete set null,
  add column knowledge_concept_id uuid references public.knowledge_concepts (id) on delete set null,
  add column fact_ids uuid[] not null default '{}';
create index flashcards_lesson_idx on public.flashcards (lesson_id);
create index flashcards_knowledge_idx on public.flashcards (knowledge_concept_id);

-- ---------- Rounds ----------

alter table public.practice_sessions
  drop constraint practice_sessions_mode_check,
  add constraint practice_sessions_mode_check
    check (mode in ('multiple-choice', 'open', 'fill-blank', 'matching', 'flashcards', 'mixed')),
  -- mistakes: questions that were answered wrong. weak: topics with low grades.
  add column focus text not null default 'all' check (focus in ('all', 'mistakes', 'weak')),
  -- What the student should know about how the round was put together, in Hebrew.
  add column note text;

-- What a round consists of, so that it can be continued later and on another device.
create table public.practice_session_items (
  session_id uuid not null,
  user_id uuid not null,
  position smallint not null check (position >= 0),
  question_id text references public.practice_questions (id) on delete cascade,
  flashcard_id text references public.flashcards (id) on delete cascade,
  primary key (session_id, position),
  constraint practice_session_items_one_item check (num_nonnulls(question_id, flashcard_id) = 1),
  foreign key (session_id, user_id)
    references public.practice_sessions (id, user_id) on delete cascade
);
create index practice_session_items_user_idx on public.practice_session_items (user_id);
create index practice_session_items_question_idx on public.practice_session_items (question_id);
create index practice_session_items_flashcard_idx on public.practice_session_items (flashcard_id);

-- ---------- Answers ----------

-- The server grades answers now: open answers need the AI, and the right answer stays on the
-- server until the student has answered.
drop trigger student_answers_grade on public.student_answers;
drop function private.grade_student_answer();
drop policy "Students start their own sessions" on public.practice_sessions;
drop policy "Students save their own answers" on public.student_answers;
revoke insert (id, user_id, mode, total_items) on public.practice_sessions from authenticated;
revoke insert (user_id, session_id, position, question_id, flashcard_id, selected_index,
  answer_text, met_criteria, known) on public.student_answers from authenticated;

alter table public.student_answers
  -- waiting: the answer is saved, and the AI has not graded it yet.
  add column status text not null default 'graded' check (status in ('graded', 'waiting')),
  -- Matching: for each term, the place of the definition that the student chose.
  add column matches smallint[],
  -- Flashcards: how well the student knew it.
  add column rating text check (rating in ('known', 'almost', 'unknown')),
  -- Open answers: the full grade, by the rubric.
  add column feedback jsonb,
  add column graded_at timestamptz,
  alter column is_correct drop not null, alter column is_correct drop default,
  alter column score drop not null, alter column score drop default;
update public.student_answers
  set rating = case when known then 'known' when not known then 'unknown' end,
      graded_at = created_at;
alter table public.student_answers
  drop column known,
  drop column met_criteria,
  add constraint student_answers_grade_shape check (
    (status = 'waiting' and score is null and is_correct is null)
    or (status = 'graded' and score is not null and is_correct is not null));
create index student_answers_waiting_idx on public.student_answers (user_id)
  where status = 'waiting';

create or replace function private.apply_student_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- The grade of an answer that was waiting. It counts for the day on which it was written.
    if old.status = 'waiting' and new.status = 'graded' and new.is_correct then
      update public.practice_sessions s set correct_items = s.correct_items + 1
        where s.id = new.session_id and s.user_id = new.user_id;
      update public.study_statistics t set answers_correct = t.answers_correct + 1
        where t.user_id = new.user_id
          and t.study_date = (new.created_at at time zone 'Asia/Jerusalem')::date;
    end if;
    return null;
  end if;

  update public.practice_sessions s
     set answered_items = s.answered_items + 1,
         correct_items = s.correct_items + coalesce(new.is_correct, false)::int,
         status = case when s.answered_items + 1 >= s.total_items then 'completed' else s.status end,
         completed_at = case when s.answered_items + 1 >= s.total_items then now() end
   where s.id = new.session_id and s.user_id = new.user_id;

  insert into public.study_statistics as t (user_id, study_date, answers_total, answers_correct)
  values (new.user_id, private.israel_today(), 1, coalesce(new.is_correct, false)::int)
  on conflict (user_id, study_date) do update
     set answers_total = t.answers_total + 1,
         answers_correct = t.answers_correct + excluded.answers_correct;
  return null;
end;
$$;
drop trigger student_answers_apply on public.student_answers;
create trigger student_answers_apply after insert or update of status on public.student_answers
  for each row execute function private.apply_student_answer();

-- Answers that are waiting have no grade yet.
create or replace view public.chapter_mastery with (security_invoker = true) as
  select a.user_id, q.chapter_id, round(avg(a.score))::int as mastery, count(*)::int as answers
    from public.student_answers a
    join public.practice_questions q on q.id = a.question_id
   where a.status = 'graded'
   group by a.user_id, q.chapter_id;

create or replace view public.weekly_grades with (security_invoker = true) as
  select g.user_id, g.week_start, round(avg(g.score))::int as grade, count(*)::int as answers
    from (
      select a.user_id, a.score,
             (a.created_at at time zone 'Asia/Jerusalem')::date
               - extract(dow from a.created_at at time zone 'Asia/Jerusalem')::int as week_start
        from public.student_answers a
       where a.question_id is not null and a.status = 'graded'
    ) g
   group by g.user_id, g.week_start;

-- How the student did on each question. A mistake is repaired when the last answer was right.
create view public.question_results with (security_invoker = true) as
  select a.user_id, a.question_id,
         count(*)::int as answers,
         count(*) filter (where not a.is_correct)::int as wrong_answers,
         (array_agg(a.is_correct order by a.created_at desc, a.id))[1] as last_correct,
         (array_agg(a.score order by a.created_at desc, a.id))[1] as last_score,
         max(a.created_at) as last_answered_at
    from public.student_answers a
   where a.question_id is not null and a.status = 'graded'
   group by a.user_id, a.question_id;

-- How the student did on each topic. `recent_score` covers the last 5 answers, so that a topic
-- that was learned in the meantime stops counting as weak.
create view public.topic_results with (security_invoker = true) as
  select r.user_id, r.chapter_id, r.lesson_id, r.topic,
         -- Text, because ids have no maximum. It is null when the material was deleted.
         max(r.knowledge_concept_id::text) as knowledge_concept_id,
         count(*)::int as answers,
         count(*) filter (where not r.is_correct)::int as wrong_answers,
         round(avg(r.score) filter (where r.age <= 5))::int as recent_score,
         max(r.created_at) as last_answered_at
    from (
      select a.user_id, q.chapter_id, q.lesson_id, q.topic, q.knowledge_concept_id,
             a.is_correct, a.score, a.created_at,
             row_number() over (partition by a.user_id, q.chapter_id, q.lesson_id, q.topic
               order by a.created_at desc, a.id) as age
        from public.student_answers a
        join public.practice_questions q on q.id = a.question_id
       where a.status = 'graded'
    ) r
   group by r.user_id, r.chapter_id, r.lesson_id, r.topic;

-- ---------- Spaced repetition ----------

create table public.flashcard_reviews (
  user_id uuid not null references public.users (id) on delete cascade,
  flashcard_id text not null references public.flashcards (id) on delete cascade,
  last_rating text not null check (last_rating in ('known', 'almost', 'unknown')),
  -- How many times in a row the card was known.
  streak smallint not null default 0 check (streak >= 0),
  reviews integer not null default 1 check (reviews > 0),
  -- How often the card was forgotten.
  lapses integer not null default 0 check (lapses >= 0),
  -- By how much the interval grows when the card is known.
  ease real not null default 2.5 check (ease between 1.3 and 3),
  interval_days smallint not null default 0 check (interval_days between 0 and 365),
  due_at timestamptz not null,
  reviewed_at timestamptz not null default now(),
  primary key (user_id, flashcard_id)
);
create index flashcard_reviews_due_idx on public.flashcard_reviews (user_id, due_at);
create index flashcard_reviews_card_idx on public.flashcard_reviews (flashcard_id);

-- ---------- Limits ----------

-- How often a student used each AI feature today. All students share one free quota.
create table public.ai_usage (
  user_id uuid not null references public.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind ~ '^[a-z-]{1,40}$'),
  uses integer not null default 0,
  primary key (user_id, day, kind)
);

do $$
declare
  t text;
begin
  foreach t in array array['practice_session_items', 'flashcard_reviews', 'ai_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;
grant select on public.question_results, public.topic_results to authenticated, service_role;

-- ---------- For the server (service_role only) ----------

-- Counts one more use for today. False, and nothing is counted, when the limit is reached.
create function public.count_ai_use(p_user_id uuid, p_kind text, p_limit integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.ai_usage as u (user_id, day, kind, uses)
    values (p_user_id, (now() at time zone 'Asia/Jerusalem')::date, p_kind, 1)
    on conflict (user_id, day, kind) do update set uses = u.uses + 1
      where u.uses < p_limit;
  return found;
end;
$$;

-- Brings the student's practice in line with their documents:
-- - every concept that the documents define has a flashcard with that definition
-- - cards and questions whose source was deleted are no longer offered. Their answers stay.
create function public.refresh_practice_material(p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('refresh_practice_material'), hashtext(p_user_id::text));
  create temp table if not exists wanted_cards (
    concept_id uuid, chapter_id text, lesson_id text, name text, back text, fact_ids uuid[]
  ) on commit drop;
  truncate pg_temp.wanted_cards;

  insert into pg_temp.wanted_cards
    select c.id, l.chapter_id, l.id, c.name, d.back, d.fact_ids
    from public.knowledge_concepts c
    join public.lesson_concepts lc on lc.concept_id = c.id and lc.user_id = c.user_id
    join public.lessons l on l.id = lc.lesson_id
    cross join lateral (
      with definitions as (
        select u.*, row_number() over (order by u.place, u.text) as n
        from (
          select s.text, s.position as place, array(
              select sf.fact_id from public.knowledge_statement_facts sf
              where sf.statement_id = s.id) as facts
            from public.knowledge_statements s
            where s.concept_id = c.id and s.origin = 'source' and s.kind = 'definition'
          union all
          -- Definitions that are still waiting to be merged.
          select f.statement, 100000, array[f.id]
            from public.document_facts f
            where f.concept_id = c.id and f.kind = 'definition' and f.verified and not exists (
              select from public.knowledge_statement_facts sf where sf.fact_id = f.id)
        ) u
      )
      -- More than two definitions are too much for one card.
      select (select string_agg(text, E'\n' order by n) from definitions where n <= 2) as back,
        array(select distinct fact from definitions, unnest(facts) as fact where n <= 2 order by 1)
          as fact_ids
    ) d
    where c.user_id = p_user_id and d.back is not null;

  insert into public.flashcards as f
      (id, owner_id, chapter_id, lesson_id, knowledge_concept_id, topic, front, back, fact_ids)
    select 'card-' || w.concept_id, p_user_id, w.chapter_id, w.lesson_id, w.concept_id, w.name,
      w.name, w.back, w.fact_ids
    from pg_temp.wanted_cards w
    on conflict (id) do update
      set chapter_id = excluded.chapter_id, lesson_id = excluded.lesson_id, topic = excluded.topic,
        front = excluded.front, back = excluded.back, fact_ids = excluded.fact_ids,
        is_published = true
      where (f.chapter_id, f.lesson_id, f.front, f.back, f.fact_ids, f.is_published) is distinct from
        (excluded.chapter_id, excluded.lesson_id, excluded.front, excluded.back, excluded.fact_ids, true);
  update public.flashcards f set is_published = false
    where f.owner_id = p_user_id and f.is_published and not exists (
      select from pg_temp.wanted_cards w where 'card-' || w.concept_id = f.id);
  update public.practice_questions q set is_published = false
    where q.owner_id = p_user_id and q.is_published and cardinality(q.fact_ids) > 0
      and not exists (
        select from public.document_facts f where f.user_id = p_user_id and f.id = any (q.fact_ids));
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'count_ai_use(uuid, text, integer)', 'refresh_practice_material(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
