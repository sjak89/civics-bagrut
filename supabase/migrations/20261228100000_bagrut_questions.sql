-- The oral examination asks only questions of past Bagrut examinations, and grades them by the
-- answer keys that the Ministry of Education published. The student may ask for help with answers.

-- Filled apart from the migrations. Only the server can read it, because it holds the answers.
create table public.bagrut_questions (
  id text primary key,
  -- The examination and the question in it, as shown to the student: "קיץ תשע״ח, שאלה 3א".
  source text not null check (source <> ''),
  question_url text not null default '',
  key_url text not null check (key_url <> ''),
  topic text not null,
  chapter_id text not null references public.curriculum_chapters (id),
  lesson_id text not null references public.lessons (id),
  skill text not null check (skill in
    ('definition', 'concept', 'example', 'comparison', 'scenario', 'application')),
  difficulty smallint not null check (difficulty between 1 and 3),
  passage text,
  prompt text not null unique check (prompt <> ''),
  -- [{"text", "points", "kind"}]: the parts of the official answer key and their weights.
  criteria jsonb not null check (jsonb_typeof(criteria) = 'array' and jsonb_array_length(criteria) > 0),
  model_answer text not null check (model_answer <> ''),
  -- A short explanation for a student who does not know the answer.
  explanation text not null check (explanation <> ''),
  created_at timestamptz not null default now()
);
create index bagrut_questions_chapter_idx on public.bagrut_questions (chapter_id);
create index bagrut_questions_lesson_idx on public.bagrut_questions (lesson_id);
alter table public.bagrut_questions enable row level security;
revoke all on public.bagrut_questions from anon, authenticated;
grant all on public.bagrut_questions to service_role;

alter table public.oral_examinations add column with_help boolean not null default false;
alter table public.examination_questions
  add column source text not null default '',
  -- The student saw the answer before the end of the question.
  add column helped boolean not null default false;

-- The examination now starts with a real question. A first question without a kind is still an
-- opening question without a score.
drop function public.start_oral_exam(uuid, text, integer, jsonb, jsonb);
create function public.start_oral_exam(
  p_user_id uuid, p_mode text, p_minutes integer, p_questions jsonb, p_first jsonb,
  p_with_help boolean default false
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- An examination that was left in the middle ends when a new one starts.
  update public.oral_examinations set status = 'abandoned', ended_at = now()
    where user_id = p_user_id and status = 'in_progress';
  insert into public.oral_examinations (user_id, mode, duration_minutes, with_help)
    values (p_user_id, p_mode, p_minutes, p_with_help) returning id into v_id;
  insert into public.examination_plans (examination_id, questions) values (v_id, p_questions);
  insert into public.examination_questions (examination_id, user_id, position, prompt, skill,
      difficulty, topic, chapter_id, lesson_id, plan_number, source)
    values (v_id, p_user_id, 0, p_first ->> 'prompt', coalesce(p_first ->> 'skill', 'intro'),
      coalesce((p_first ->> 'difficulty')::smallint, 2), coalesce(p_first ->> 'topic', ''),
      (select id from public.curriculum_chapters where id = p_first ->> 'chapterId'),
      (select id from public.lessons where id = p_first ->> 'lessonId'),
      (p_first ->> 'number')::smallint, coalesce(p_first ->> 'source', ''));
  return v_id;
end;
$$;
revoke execute on function public.start_oral_exam(uuid, text, integer, jsonb, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.start_oral_exam(uuid, text, integer, jsonb, jsonb, boolean)
  to service_role;

create or replace function public.advance_oral_exam(
  p_examination_id uuid, p_step integer, p_elapsed integer, p_coverage text, p_question jsonb,
  p_finished boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_exam public.oral_examinations;
  v_position smallint;
begin
  select * into v_exam from public.oral_examinations where id = p_examination_id for update;
  if not found or v_exam.status <> 'in_progress' or v_exam.is_finished or v_exam.step <> p_step then
    return false;
  end if;
  select max(position) into v_position
    from public.examination_questions where examination_id = p_examination_id;
  if p_coverage is null then
    update public.examination_questions set follow_ups = follow_ups + 1
      where examination_id = p_examination_id and position = v_position;
  else
    update public.examination_plans
      set coverage = coverage || jsonb_build_object(v_position::text, p_coverage)
      where examination_id = p_examination_id;
  end if;
  if p_question is not null then
    insert into public.examination_questions (examination_id, user_id, position, prompt, skill,
        difficulty, topic, chapter_id, lesson_id, plan_number, source)
      values (p_examination_id, v_exam.user_id, v_position + 1, p_question ->> 'prompt',
        p_question ->> 'skill', (p_question ->> 'difficulty')::smallint, p_question ->> 'topic',
        (select id from public.curriculum_chapters where id = p_question ->> 'chapterId'),
        (select id from public.lessons where id = p_question ->> 'lessonId'),
        (p_question ->> 'number')::smallint, coalesce(p_question ->> 'source', ''));
  end if;
  update public.oral_examinations
    set step = step + 1, elapsed_seconds = greatest(elapsed_seconds, p_elapsed),
      is_finished = p_finished
    where id = p_examination_id;
  return true;
end;
$$;

-- An answer that was explained first says nothing about what the student knows.
create or replace view public.learning_results with (security_invoker = true) as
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
   where e.status = 'completed' and a.score is not null and q.skill <> 'intro' and not q.helped
     and btrim(a.transcript) <> '';
