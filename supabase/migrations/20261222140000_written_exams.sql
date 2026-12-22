-- The written exam simulator: whole practice exams, the student's answers, and their grades.
--
-- An exam moves through: preparing (the AI writes the questions), ready, in_progress, grading,
-- graded. The database owns the clock, and students change an exam only through the functions
-- below, so they cannot give themselves time or points. Correct answers are in a separate table
-- that opens only when the exam was handed in.

create table public.written_exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  status text not null default 'preparing'
    check (status in ('preparing', 'ready', 'in_progress', 'grading', 'graded')),
  -- What the student asked for: {"format", "style", "difficulty", "chapterIds", "timing"}.
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  -- The structure: [{"title", "instructions", "points", "groups": [{"required", "points"}]}].
  parts jsonb not null check (jsonb_typeof(parts) = 'array'),
  -- Null for an exam without a time limit.
  duration_minutes smallint check (duration_minutes between 1 and 600),
  started_at timestamptz,
  deadline_at timestamptz,
  submitted_at timestamptz,
  graded_at timestamptz,
  grade smallint check (grade between 0 and 100),

  -- Work of the server. `draft` holds answers of the AI, so students may not read it.
  draft jsonb,
  attempts smallint not null default 0,
  -- True when the server gave up, until the student asks for another try.
  is_stopped boolean not null default false,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check ((status in ('preparing', 'ready')) = (started_at is null)),
  check ((status in ('grading', 'graded')) = (submitted_at is not null)),
  check ((status = 'graded') = (grade is not null)),
  check ((status = 'graded') = (graded_at is not null))
);
create index written_exams_user_idx on public.written_exams (user_id, created_at desc);
create index written_exams_open_idx on public.written_exams (next_attempt_at)
  where status in ('preparing', 'grading') and not is_stopped;

-- A copy of each question as the student saw it. It stays when lessons or documents change.
create table public.written_exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null,
  user_id uuid not null,
  position smallint not null check (position >= 0),
  -- Indexes into `parts` and its `groups`.
  part smallint not null check (part >= 0),
  part_group smallint not null check (part_group >= 0),
  type text not null check (type in ('multiple-choice', 'open')),
  points smallint not null check (points between 1 and 100),
  chapter_id text references public.curriculum_chapters (id) on delete set null,
  lesson_id text references public.lessons (id) on delete set null,
  topic text not null,
  prompt text not null check (char_length(prompt) > 0),
  passage text,
  options text[],
  unique (exam_id, position),
  unique (id, exam_id, user_id),
  check ((type = 'multiple-choice') = (coalesce(cardinality(options), 0) between 2 and 6)),
  foreign key (exam_id, user_id) references public.written_exams (id, user_id) on delete cascade
);
create index written_exam_questions_user_idx on public.written_exam_questions (user_id);
create index written_exam_questions_chapter_idx on public.written_exam_questions (chapter_id);
create index written_exam_questions_lesson_idx on public.written_exam_questions (lesson_id);

-- What the student may see only after handing in.
create table public.written_exam_keys (
  question_id uuid primary key,
  exam_id uuid not null,
  user_id uuid not null,
  correct_index smallint,
  explanation text,
  -- [{"text", "points", "kind"}]
  criteria jsonb not null default '[]' check (jsonb_typeof(criteria) = 'array'),
  model_answer text,
  fact_ids uuid[] not null default '{}',
  foreign key (question_id, exam_id, user_id)
    references public.written_exam_questions (id, exam_id, user_id) on delete cascade
);
create index written_exam_keys_exam_idx on public.written_exam_keys (exam_id);
create index written_exam_keys_user_idx on public.written_exam_keys (user_id);

create table public.written_exam_answers (
  question_id uuid primary key,
  exam_id uuid not null,
  user_id uuid not null,
  answer_text text not null default '' check (char_length(answer_text) <= 8000),
  selected_index smallint,
  is_flagged boolean not null default false,
  saved_at timestamptz,
  -- Written by the server. `is_counted` is false for answers beyond the required number.
  is_counted boolean,
  score numeric(5, 2) check (score >= 0),
  feedback jsonb,
  foreign key (question_id, exam_id, user_id)
    references public.written_exam_questions (id, exam_id, user_id) on delete cascade
);
create index written_exam_answers_exam_idx on public.written_exam_answers (exam_id);
create index written_exam_answers_user_idx on public.written_exam_answers (user_id);

-- What was learned from official exams and answer keys that the student uploaded: how they ask
-- and how they grade. One row for every document that was checked, also when it is not an exam.
create table public.exam_document_styles (
  document_id uuid primary key,
  user_id uuid not null,
  style jsonb,
  created_at timestamptz not null default now(),
  foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade
);
create index exam_document_styles_user_idx on public.exam_document_styles (user_id);

create trigger written_exams_updated_at before update on public.written_exams
  for each row execute function private.set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array[
    'written_exams', 'written_exam_questions', 'written_exam_keys', 'written_exam_answers',
    'exam_document_styles'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array[
    'written_exams', 'written_exam_questions', 'written_exam_answers', 'exam_document_styles'
  ] loop
    execute format(
      'create policy "Students read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;
create policy "Students read the key after handing in" on public.written_exam_keys
  for select to authenticated using (
    user_id = (select auth.uid())
    and exists (
      select from public.written_exams e where e.id = exam_id and e.submitted_at is not null
    )
  );

-- Every column except `draft` and the lease id.
grant select (
  id, user_id, title, status, settings, parts, duration_minutes, started_at, deadline_at,
  submitted_at, graded_at, grade, attempts, is_stopped, last_error, next_attempt_at, lease_until,
  created_at, updated_at
) on public.written_exams to authenticated;
grant select on public.written_exam_questions, public.written_exam_keys,
  public.written_exam_answers, public.exam_document_styles to authenticated;

-- ---------- The clock ----------

-- The last automatic save may arrive a little late.
create function private.exam_grace() returns interval
language sql immutable set search_path = ''
as $$ select interval '60 seconds' $$;

-- Hands in the exams whose time is over. Null means the exams of every student.
create function private.close_expired_exams(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.written_exams
    set status = 'grading', submitted_at = deadline_at, next_attempt_at = now(), attempts = 0,
      is_stopped = false, last_error = null
    where status = 'in_progress' and deadline_at + private.exam_grace() < now()
      and (p_user_id is null or user_id = p_user_id);
$$;
revoke execute on function private.close_expired_exams(uuid) from public, anon, authenticated;

-- ---------- For the student ----------

create function public.close_expired_exams()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform private.close_expired_exams((select auth.uid()));
end;
$$;

-- Starts the clock. Starting twice changes nothing.
create function public.start_written_exam(p_exam_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.written_exams
    set status = 'in_progress', started_at = now(),
      deadline_at = now() + make_interval(mins => duration_minutes)
    where id = p_exam_id and user_id = (select auth.uid()) and status = 'ready';
  if not found and not exists (
    select from public.written_exams
      where id = p_exam_id and user_id = (select auth.uid()) and started_at is not null
  ) then
    raise exception 'unknown exam' using errcode = 'P0002';
  end if;
end;
$$;

-- p_answers: [{"questionId", "text", "selected", "flagged"}]. False when the exam is closed.
create function public.save_written_answers(p_exam_id uuid, p_answers jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Locks the exam, so an answer cannot slip in while it is being handed in.
  perform from public.written_exams
    where id = p_exam_id and user_id = (select auth.uid()) and status = 'in_progress'
      and (deadline_at is null or now() <= deadline_at + private.exam_grace())
    for update;
  if not found then
    return false;
  end if;
  update public.written_exam_answers a
    set answer_text = case when q.type = 'open' then coalesce(v.text, '') else '' end,
      selected_index = case when q.type = 'multiple-choice'
        and v.selected between 0 and cardinality(q.options) - 1 then v.selected end,
      is_flagged = coalesce(v.flagged, false),
      saved_at = now()
    from jsonb_to_recordset(p_answers)
        as v ("questionId" uuid, text text, selected integer, flagged boolean)
      join public.written_exam_questions q on q.id = v."questionId" and q.exam_id = p_exam_id
    where a.question_id = q.id;
  return true;
end;
$$;

-- Hands the exam in. Doing it twice changes nothing.
create function public.submit_written_exam(p_exam_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.written_exams
    set status = 'grading', submitted_at = least(now(), coalesce(deadline_at, now())),
      next_attempt_at = now(), attempts = 0, is_stopped = false, last_error = null
    where id = p_exam_id and user_id = (select auth.uid()) and status = 'in_progress';
  if not found and not exists (
    select from public.written_exams
      where id = p_exam_id and user_id = (select auth.uid()) and submitted_at is not null
  ) then
    raise exception 'unknown exam' using errcode = 'P0002';
  end if;
end;
$$;

-- Another try after the server gave up on writing or grading.
create function public.retry_written_exam(p_exam_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select from public.written_exams where id = p_exam_id and user_id = (select auth.uid())
  ) then
    raise exception 'unknown exam' using errcode = 'P0002';
  end if;
  update public.written_exams
    set is_stopped = false, attempts = 0, last_error = null, next_attempt_at = now()
    where id = p_exam_id and is_stopped and status in ('preparing', 'grading');
end;
$$;

-- ---------- For the server (service_role only) ----------

-- Null when the student already asked for `p_limit` exams today, or one is still being written.
create function public.create_written_exam(
  p_user_id uuid, p_title text, p_settings jsonb, p_parts jsonb, p_minutes integer, p_draft jsonb,
  p_limit integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('create_written_exam'), hashtext(p_user_id::text));
  if (select count(*) from public.written_exams
        where user_id = p_user_id
          and (created_at at time zone 'Asia/Jerusalem')::date = private.israel_today()) >= p_limit
    or exists (select from public.written_exams
        where user_id = p_user_id and status = 'preparing' and not is_stopped) then
    return null;
  end if;
  insert into public.written_exams (user_id, title, settings, parts, duration_minutes, draft)
    values (p_user_id, p_title, p_settings, p_parts, p_minutes, p_draft)
    returning id into v_id;
  return v_id;
end;
$$;

-- Hands one exam that has to be written or graded to a runner. Grading comes first: that
-- student is waiting for a result.
create function public.claim_written_exam(p_lease_seconds integer)
returns setof public.written_exams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.written_exams;
begin
  perform pg_advisory_xact_lock(hashtext('claim_written_exam'));
  perform private.close_expired_exams(null);
  select e.* into v_row
    from public.written_exams e
    where e.status in ('preparing', 'grading') and not e.is_stopped
      and e.next_attempt_at <= now()
      and (e.lease_until is null or e.lease_until < now())
    order by e.status = 'preparing', e.next_attempt_at
    limit 1;
  if not found then
    return;
  end if;
  return query
    update public.written_exams set
      -- A lease that ran out means that the previous runner died in the middle.
      attempts = attempts + (case when v_row.lease_until is null then 0 else 1 end),
      lease_id = gen_random_uuid(),
      lease_until = now() + make_interval(secs => p_lease_seconds)
      where id = v_row.id
      returning *;
end;
$$;

-- Saves the finished questions and opens the exam. False when another runner took over.
-- p_questions: [{"part", "group", "type", "points", "chapterId", "lessonId", "topic", "prompt",
--   "passage", "options", "correctIndex", "explanation", "criteria", "modelAnswer", "factIds"}]
create function public.save_written_exam_questions(
  p_exam_id uuid, p_lease_id uuid, p_questions jsonb
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
  v_question uuid;
  q jsonb;
  n integer := 0;
begin
  update public.written_exams
    set status = 'ready', draft = null, attempts = 0, last_error = null,
      lease_id = null, lease_until = null
    where id = p_exam_id and lease_id = p_lease_id and status = 'preparing'
    returning user_id into v_user;
  if not found then
    return false;
  end if;
  for q in select value from jsonb_array_elements(p_questions) loop
    insert into public.written_exam_questions
        (exam_id, user_id, position, part, part_group, type, points, chapter_id, lesson_id, topic,
         prompt, passage, options)
      values (p_exam_id, v_user, n, (q ->> 'part')::int, (q ->> 'group')::int, q ->> 'type',
        (q ->> 'points')::int,
        -- Both may have been removed while the AI was writing.
        (select c.id from public.curriculum_chapters c where c.id = q ->> 'chapterId'),
        (select l.id from public.lessons l where l.id = q ->> 'lessonId'),
        q ->> 'topic', q ->> 'prompt', q ->> 'passage',
        case when jsonb_typeof(q -> 'options') = 'array'
          then array(select jsonb_array_elements_text(q -> 'options')) end)
      returning id into v_question;
    insert into public.written_exam_keys
        (question_id, exam_id, user_id, correct_index, explanation, criteria, model_answer, fact_ids)
      values (v_question, p_exam_id, v_user, (q ->> 'correctIndex')::int, q ->> 'explanation',
        coalesce(nullif(q -> 'criteria', 'null'), '[]'), q ->> 'modelAnswer',
        array(select jsonb_array_elements_text(coalesce(nullif(q -> 'factIds', 'null'), '[]'))::uuid));
    insert into public.written_exam_answers (question_id, exam_id, user_id)
      values (v_question, p_exam_id, v_user);
    n := n + 1;
  end loop;
  return true;
end;
$$;

-- Saves all grades at once. False when another runner took over.
-- p_answers: [{"questionId", "counted", "score", "feedback"}]
create function public.save_written_exam_grades(
  p_exam_id uuid, p_lease_id uuid, p_grade integer, p_answers jsonb
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.written_exams
    set status = 'graded', grade = p_grade, graded_at = now(), draft = null, attempts = 0,
      last_error = null, lease_id = null, lease_until = null
    where id = p_exam_id and lease_id = p_lease_id and status = 'grading';
  if not found then
    return false;
  end if;
  update public.written_exam_answers a
    set is_counted = v.counted, score = v.score, feedback = v.feedback
    from jsonb_to_recordset(p_answers)
      as v ("questionId" uuid, counted boolean, score numeric, feedback jsonb)
    where a.question_id = v."questionId" and a.exam_id = p_exam_id;
  return true;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'close_expired_exams()', 'start_written_exam(uuid)', 'save_written_answers(uuid, jsonb)',
    'submit_written_exam(uuid)', 'retry_written_exam(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array[
    'create_written_exam(uuid, text, jsonb, jsonb, integer, jsonb, integer)',
    'claim_written_exam(integer)', 'save_written_exam_questions(uuid, uuid, jsonb)',
    'save_written_exam_grades(uuid, uuid, integer, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
