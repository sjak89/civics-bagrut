-- The spoken oral examination: the prepared questions, the transcript, and the steps of an
-- examination. Builds on the tables of 20261222080300_oral_examinations.sql.

alter table public.oral_examinations
  drop constraint oral_examinations_status_check,
  drop constraint oral_examinations_ended;
alter table public.oral_examinations
  add column mode text not null default 'standard' check (mode in ('short', 'standard', 'full')),
  -- Counts the decisions of the examiner, so that a repeated request does not skip a question.
  add column step integer not null default 0,
  -- Time that the student was really in the examination, without breaks in the connection.
  add column elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  -- The examiner has asked everything, or the time is up.
  add column is_finished boolean not null default false,
  add column voice_connections smallint not null default 0,
  add column grading_until timestamptz,
  add column grading_attempts smallint not null default 0,
  -- Why the grading did not succeed, in Hebrew.
  add column grading_error text,
  add constraint oral_examinations_status_check
    check (status in ('in_progress', 'grading', 'completed', 'abandoned')),
  add constraint oral_examinations_ended check ((status = 'in_progress') = (ended_at is null));

alter table public.examination_questions
  -- intro: an opening question that gets no score.
  add column skill text not null default 'concept' check (skill in
    ('intro', 'definition', 'concept', 'example', 'comparison', 'scenario', 'application')),
  add column difficulty smallint not null default 2 check (difficulty between 1 and 3),
  add column topic text not null default '',
  add column lesson_id text references public.lessons (id) on delete set null,
  -- Which of the prepared questions this is.
  add column plan_number smallint,
  add column follow_ups smallint not null default 0;
create index examination_questions_lesson_idx on public.examination_questions (lesson_id);

alter table public.examination_reports
  add column practice text[] not null default '{}',
  add column lesson_ids text[] not null default '{}',
  add column question_count smallint not null default 0;

-- What the student must not see before the end: every prepared question with its criteria and
-- answer, and what the examiner noted about each answer. Only the server can read it.
create table public.examination_plans (
  examination_id uuid primary key references public.oral_examinations (id) on delete cascade,
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  -- By the position of the question: full, partial, wrong or none.
  coverage jsonb not null default '{}' check (jsonb_typeof(coverage) = 'object')
);
alter table public.examination_plans enable row level security;
grant all on public.examination_plans to service_role;

-- Everything that was said, in order.
create table public.examination_turns (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null,
  user_id uuid not null,
  question_id uuid not null,
  number bigint generated always as identity,
  -- Chosen by the browser, so that sending the same turn again corrects it.
  key text not null check (char_length(key) between 1 and 60),
  role text not null check (role in ('examiner', 'student')),
  via text not null check (via in ('voice', 'text')),
  text text not null check (char_length(text) between 1 and 8000),
  at_seconds integer not null default 0 check (at_seconds >= 0),
  created_at timestamptz not null default now(),
  unique (examination_id, key),
  foreign key (question_id, examination_id, user_id)
    references public.examination_questions (id, examination_id, user_id) on delete cascade
);
create index examination_turns_question_idx on public.examination_turns (question_id);
create index examination_turns_user_idx on public.examination_turns (user_id);
alter table public.examination_turns enable row level security;
create policy "Students read their own examinations" on public.examination_turns
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.examination_turns to authenticated;
grant all on public.examination_turns to service_role;

create policy "Students delete their own examinations" on public.oral_examinations
  for delete to authenticated using (user_id = (select auth.uid()));
grant delete on public.oral_examinations to authenticated;

-- Counted apart from the examinations, so that deleting one does not reset the count.
create table public.oral_exam_usage (
  user_id uuid not null references public.users (id) on delete cascade,
  day date not null,
  examinations integer not null default 0,
  primary key (user_id, day)
);
alter table public.oral_exam_usage enable row level security;
create policy "Students read their own rows" on public.oral_exam_usage
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.oral_exam_usage to authenticated;
grant all on public.oral_exam_usage to service_role;

-- ---------- For the server (service_role only) ----------

-- Counts one more examination for today. False when the limit is reached.
create function public.count_oral_exam(p_user_id uuid, p_limit integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.oral_exam_usage as u (user_id, day, examinations)
    values (p_user_id, (now() at time zone 'Asia/Jerusalem')::date, 1)
    on conflict (user_id, day) do update set examinations = u.examinations + 1
      where u.examinations < p_limit;
  return found;
end;
$$;

-- Saves an examination with its prepared questions and asks the first one.
create function public.start_oral_exam(
  p_user_id uuid, p_mode text, p_minutes integer, p_questions jsonb, p_first jsonb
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
  insert into public.oral_examinations (user_id, mode, duration_minutes)
    values (p_user_id, p_mode, p_minutes) returning id into v_id;
  insert into public.examination_plans (examination_id, questions) values (v_id, p_questions);
  insert into public.examination_questions (examination_id, user_id, position, prompt, skill)
    values (v_id, p_user_id, 0, p_first ->> 'prompt', 'intro');
  return v_id;
end;
$$;

-- p_turns: [{"key", "position", "role", "via", "text", "at"}]. A turn that was saved before gets
-- its new text, because a transcript can still grow after the examiner moved on.
create function public.save_oral_exam_turns(p_examination_id uuid, p_turns jsonb)
returns void
language sql
set search_path = ''
as $$
  insert into public.examination_turns as t
      (examination_id, user_id, question_id, key, role, via, text, at_seconds)
    select q.examination_id, q.user_id, q.id, r ->> 'key', r ->> 'role', r ->> 'via',
      r ->> 'text', (r ->> 'at')::integer
    from jsonb_array_elements(p_turns) with ordinality as x (r, place)
    join public.examination_questions q
      on q.examination_id = p_examination_id and q.position = (r ->> 'position')::smallint
    join public.oral_examinations e on e.id = q.examination_id and e.status = 'in_progress'
    order by place
    on conflict (examination_id, key) do update set text = excluded.text
      where t.role = excluded.role and t.text <> excluded.text;
$$;

-- Moves an examination one step on, as one change. Returns false when it already moved.
-- p_coverage: what the examiner noted about the current question, or null for a follow-up.
-- p_question: the next question, or null.
create function public.advance_oral_exam(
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
        difficulty, topic, chapter_id, lesson_id, plan_number)
      values (p_examination_id, v_exam.user_id, v_position + 1, p_question ->> 'prompt',
        p_question ->> 'skill', (p_question ->> 'difficulty')::smallint, p_question ->> 'topic',
        (select id from public.curriculum_chapters where id = p_question ->> 'chapterId'),
        (select id from public.lessons where id = p_question ->> 'lessonId'),
        (p_question ->> 'number')::smallint);
  end if;
  update public.oral_examinations
    set step = step + 1, elapsed_seconds = greatest(elapsed_seconds, p_elapsed),
      is_finished = p_finished
    where id = p_examination_id;
  return true;
end;
$$;

-- One more live connection. False when the examination ended or used all its connections.
create function public.count_voice_connection(p_examination_id uuid, p_limit integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.oral_examinations set voice_connections = voice_connections + 1
    where id = p_examination_id and status = 'in_progress' and voice_connections < p_limit;
  return found;
end;
$$;

-- Gives the grading of an examination to one server request for a while.
create function public.claim_oral_exam_grading(p_examination_id uuid, p_lease_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.oral_examinations
    set grading_until = now() + make_interval(secs => p_lease_seconds),
      grading_attempts = grading_attempts + 1, grading_error = null
    where id = p_examination_id and status = 'grading'
      and (grading_until is null or grading_until < now());
  return found;
end;
$$;

-- Saves the evaluations and the report together. p_answers: [{"question_id", "transcript",
-- "score", "evaluation"}], p_report: the columns of examination_reports.
create function public.save_oral_exam_report(
  p_examination_id uuid, p_answers jsonb, p_report jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select user_id into v_user from public.oral_examinations
    where id = p_examination_id and status = 'grading' for update;
  if not found then
    return;
  end if;
  insert into public.examination_answers
      (question_id, examination_id, user_id, transcript, score, evaluation)
    select (a ->> 'question_id')::uuid, p_examination_id, v_user, a ->> 'transcript',
      (a ->> 'score')::smallint, a -> 'evaluation'
    from jsonb_array_elements(p_answers) a;
  insert into public.examination_reports (examination_id, user_id, overall_score, category_scores,
      summary, strengths, weaknesses, recommendations, practice, lesson_ids, question_count)
    select p_examination_id, v_user, r.overall_score, r.category_scores, r.summary, r.strengths,
      r.weaknesses, r.recommendations, r.practice, r.lesson_ids, r.question_count
    from jsonb_populate_record(null::public.examination_reports, p_report) r;
  update public.oral_examinations set status = 'completed', grading_until = null
    where id = p_examination_id;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'count_oral_exam(uuid, integer)', 'start_oral_exam(uuid, text, integer, jsonb, jsonb)',
    'save_oral_exam_turns(uuid, jsonb)',
    'advance_oral_exam(uuid, integer, integer, text, jsonb, boolean)',
    'count_voice_connection(uuid, integer)', 'claim_oral_exam_grading(uuid, integer)',
    'save_oral_exam_report(uuid, jsonb, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
