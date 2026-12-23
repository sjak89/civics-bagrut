-- Learning analytics: one list of graded results from practice and both kinds of exams, the
-- learning history, every try of a lesson check, and the study plan of each day.
--
-- Everything is derived from what the server graded. The views run with the rights of the
-- student (security_invoker), so row level security of the tables decides what they show.

-- ---------- Lesson checks ----------

-- `learning_progress.check_score` keeps only the best try. Progress needs all of them.
create table public.lesson_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);
create index lesson_checks_user_idx on public.lesson_checks (user_id, created_at desc);
create index lesson_checks_lesson_idx on public.lesson_checks (lesson_id);
alter table public.lesson_checks enable row level security;
create policy "Students read their own rows" on public.lesson_checks
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.lesson_checks to authenticated;
grant all on public.lesson_checks to service_role;

-- The best try is all that is known about the time before this table.
insert into public.lesson_checks (user_id, lesson_id, score, created_at)
  select user_id, lesson_id, check_score, coalesce(completed_at, updated_at)
    from public.learning_progress where check_score is not null;

create or replace function public.record_lesson_check(p_lesson_id text, p_answers integer[])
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
  insert into public.lesson_checks (user_id, lesson_id, score) values (student, p_lesson_id, v_score);
  return v_score;
end;
$$;

-- ---------- Results ----------

-- Every graded answer to a question, wherever it was given. Flashcards are left out: students
-- rate those themselves. So are blank answers in exams: they may only mean that time ran out.
--
-- `knowledge` and `application` say how well the answer presented a concept, and how well it
-- used the concept on a case. Null when the question does not test it.
create view public.learning_results with (security_invoker = true) as
  select a.user_id, 'practice'::text as source, a.question_id as item_id, a.created_at as answered_at,
         q.chapter_id, q.lesson_id, q.topic, q.question_type as format, a.score::int as score,
         case when q.question_type = 'open'
           then round((a.feedback -> 'dimensions' ->> 'knowledge')::numeric)::int
           when q.difficulty = 1 then a.score::int end as knowledge,
         case when q.question_type = 'open'
           then round((a.feedback -> 'dimensions' ->> 'application')::numeric)::int
           when q.difficulty = 3 then a.score::int end as application
    from public.student_answers a
    join public.practice_questions q on q.id = a.question_id
   where a.status = 'graded'
  union all
  select a.user_id, 'written', a.question_id::text, e.submitted_at,
         q.chapter_id, q.lesson_id, q.topic, q.type, least(100, round(100 * a.score / q.points))::int,
         c.knowledge, c.application
    from public.written_exam_answers a
    join public.written_exam_questions q on q.id = a.question_id
    join public.written_exams e on e.id = a.exam_id
    left join public.written_exam_keys k on k.question_id = a.question_id
    -- The criteria of the key and of the feedback are in the same order.
    left join lateral (
      select round(100 * sum(m.points * m.share) filter (where m.kind = 'knowledge')
               / nullif(sum(m.points) filter (where m.kind = 'knowledge'), 0))::int as knowledge,
             round(100 * sum(m.points * m.share) filter (where m.kind = 'application')
               / nullif(sum(m.points) filter (where m.kind = 'application'), 0))::int as application
        from (
          select (r.value ->> 'points')::numeric as points,
                 coalesce(r.value ->> 'kind', 'knowledge') as kind,
                 case a.feedback -> 'criteria' -> (r.ordinality::int - 1) ->> 'met'
                   when 'full' then 1 when 'partial' then 0.5 else 0 end as share
            from jsonb_array_elements(k.criteria) with ordinality r
        ) m
    ) c on a.feedback is not null
   where e.status = 'graded' and a.is_counted and a.score is not null
     and (a.selected_index is not null or btrim(a.answer_text) <> '')
  union all
  select a.user_id, 'oral', a.question_id::text, coalesce(e.ended_at, e.started_at),
         q.chapter_id, q.lesson_id, q.topic, 'oral', a.score::int,
         case when q.skill = 'definition' then a.score::int end,
         case when q.skill in ('scenario', 'application') then a.score::int end
    from public.examination_answers a
    join public.examination_questions q on q.id = a.question_id
    join public.oral_examinations e on e.id = a.examination_id
   where e.status = 'completed' and a.score is not null and q.skill <> 'intro'
     and btrim(a.transcript) <> '';

-- How well a chapter is known now: the average of its last 20 results, from every source.
create or replace view public.chapter_mastery with (security_invoker = true) as
  select r.user_id, r.chapter_id,
         round(avg(r.score) filter (where r.age <= 20))::int as mastery, count(*)::int as answers
    from (
      select l.user_id, l.chapter_id, l.score,
             row_number() over (partition by l.user_id, l.chapter_id
               order by l.answered_at desc, l.item_id) as age
        from public.learning_results l
       where l.chapter_id is not null
    ) r
   group by r.user_id, r.chapter_id;

-- Average result per week. Weeks start on Sunday, in Israel time.
create or replace view public.weekly_grades with (security_invoker = true) as
  select g.user_id, g.week_start, round(avg(g.score))::int as grade, count(*)::int as answers
    from (
      select l.user_id, l.score,
             (l.answered_at at time zone 'Asia/Jerusalem')::date
               - extract(dow from l.answered_at at time zone 'Asia/Jerusalem')::int as week_start
        from public.learning_results l
    ) g
   group by g.user_id, g.week_start;

-- ---------- History ----------

-- What the student did, one row for each thing. A row disappears when its source is deleted.
create view public.learning_history with (security_invoker = true) as
  select p.user_id, 'lesson'::text as kind, p.lesson_id as ref_id, p.completed_at as happened_at,
         l.title, l.chapter_id, null::text as mode, null::text as focus, null::int as score,
         null::int as answered, null::int as total
    from public.learning_progress p join public.lessons l on l.id = p.lesson_id
   where p.status = 'completed'
  union all
  select c.user_id, 'check', c.id::text, c.created_at, l.title, l.chapter_id, l.id, null,
         c.score::int, null, null
    from public.lesson_checks c join public.lessons l on l.id = c.lesson_id
  union all
  select s.user_id, 'practice', s.id::text, a.last_at, null, null, s.mode, s.focus, a.score,
         s.answered_items::int, s.total_items::int
    from public.practice_sessions s
    cross join lateral (
      select max(x.created_at) as last_at,
             round(avg(x.score) filter (where x.question_id is not null))::int as score
        from public.student_answers x where x.session_id = s.id
    ) a
   where s.answered_items > 0
  union all
  select e.user_id, 'oral', e.id::text, e.ended_at, null, null, e.mode, null, r.overall_score::int,
         null, null
    from public.oral_examinations e
    left join public.examination_reports r on r.examination_id = e.id
   where e.status in ('grading', 'completed')
  union all
  select w.user_id, 'written', w.id::text, w.submitted_at, w.title, null, null, null, w.grade::int,
         null, null
    from public.written_exams w
   where w.submitted_at is not null;

grant select on public.learning_results, public.learning_history to authenticated, service_role;

-- ---------- The plan of the day ----------

-- Made on the first visit of the day from the student's data, and kept, so that it does not
-- change under the student's hands. Whether a step is done follows from the other tables.
create table public.study_plans (
  user_id uuid not null references public.users (id) on delete cascade,
  plan_date date not null,
  -- Checked by `planStepSchema` in src/server/analytics/plan.ts when it is read.
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 20000),
  minutes smallint not null check (minutes between 1 and 600),
  -- Why the day looks like this, in Hebrew.
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (user_id, plan_date)
);
alter table public.study_plans enable row level security;
create policy "Students read their own plans" on public.study_plans
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students save their own plans" on public.study_plans
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students replace their own plans" on public.study_plans
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.study_plans to authenticated;
grant all on public.study_plans to service_role;
