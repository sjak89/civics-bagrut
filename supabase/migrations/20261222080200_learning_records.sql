-- What each student did: lesson progress, practice results and daily totals.
-- Totals and grades are computed here, in triggers, so a client cannot send its own.

create table public.learning_progress (
  user_id uuid not null references public.users (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  -- Where the student stopped inside the lesson, 0 to 100.
  last_position smallint not null default 0 check (last_position between 0 and 100),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index learning_progress_lesson_id_idx on public.learning_progress (lesson_id);
create index learning_progress_recent_idx on public.learning_progress (user_id, updated_at desc);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('multiple-choice', 'open', 'flashcards', 'mixed')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  total_items smallint not null check (total_items between 1 and 100),
  answered_items smallint not null default 0,
  correct_items smallint not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_sessions_counts check (
    correct_items between 0 and answered_items and answered_items <= total_items
  ),
  -- Lets child rows prove that they belong to the same student as the session.
  constraint practice_sessions_id_user_key unique (id, user_id)
);
create index practice_sessions_user_idx on public.practice_sessions (user_id, created_at desc);

create table public.student_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  session_id uuid not null,
  position smallint not null check (position >= 0),
  question_id text references public.practice_questions (id) on delete cascade,
  flashcard_id text references public.flashcards (id) on delete cascade,
  selected_index smallint,
  answer_text text check (char_length(answer_text) <= 10000),
  -- Indexes of the rubric criteria the student marked as covered.
  met_criteria smallint[],
  known boolean,
  -- Always overwritten by the grading trigger.
  is_correct boolean not null default false,
  score smallint not null default 0 check (score between 0 and 100),
  created_at timestamptz not null default now(),
  constraint student_answers_one_item check (num_nonnulls(question_id, flashcard_id) = 1),
  constraint student_answers_position_key unique (session_id, position),
  constraint student_answers_session_fkey foreign key (session_id, user_id)
    references public.practice_sessions (id, user_id) on delete cascade
);
create index student_answers_user_idx on public.student_answers (user_id, created_at desc);
create index student_answers_question_idx on public.student_answers (question_id);
create index student_answers_flashcard_idx on public.student_answers (flashcard_id);

-- One row per student per day, in Israel time.
create table public.study_statistics (
  user_id uuid not null references public.users (id) on delete cascade,
  study_date date not null,
  study_seconds integer not null default 0 check (study_seconds between 0 and 86400),
  answers_total integer not null default 0 check (answers_total >= 0),
  answers_correct integer not null default 0 check (answers_correct between 0 and answers_total),
  lessons_completed integer not null default 0 check (lessons_completed >= 0),
  last_heartbeat_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, study_date)
);

create trigger learning_progress_updated_at before update on public.learning_progress
  for each row execute function private.set_updated_at();
create trigger practice_sessions_updated_at before update on public.practice_sessions
  for each row execute function private.set_updated_at();
create trigger study_statistics_updated_at before update on public.study_statistics
  for each row execute function private.set_updated_at();

create function private.israel_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Jerusalem')::date $$;

-- Runs as the student, so a question that RLS hides from them cannot be answered.
create function private.grade_student_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  question record;
begin
  if new.flashcard_id is not null then
    if new.known is null
      or not exists (select 1 from public.flashcards f where f.id = new.flashcard_id) then
      raise exception 'invalid flashcard answer' using errcode = '23514';
    end if;
    new.selected_index := null;
    new.answer_text := null;
    new.met_criteria := null;
    new.is_correct := new.known;
    new.score := case when new.known then 100 else 0 end;
    return new;
  end if;

  select q.question_type, q.correct_index, cardinality(q.options) as option_count,
         cardinality(q.criteria) as criteria_count
    into question
    from public.practice_questions q
   where q.id = new.question_id;
  if not found then
    raise exception 'unknown question' using errcode = '23503';
  end if;

  new.known := null;
  if question.question_type = 'multiple-choice' then
    if new.selected_index is null or new.selected_index < 0
      or new.selected_index >= question.option_count then
      raise exception 'invalid option' using errcode = '23514';
    end if;
    new.answer_text := null;
    new.met_criteria := null;
    new.is_correct := new.selected_index = question.correct_index;
    new.score := case when new.is_correct then 100 else 0 end;
  else
    if coalesce(btrim(new.answer_text), '') = '' then
      raise exception 'empty answer' using errcode = '23514';
    end if;
    new.selected_index := null;
    new.met_criteria := array(
      select distinct c from unnest(coalesce(new.met_criteria, '{}')) as c
       where c >= 0 and c < question.criteria_count order by c
    );
    new.score := round(100.0 * cardinality(new.met_criteria) / question.criteria_count);
    new.is_correct := cardinality(new.met_criteria) = question.criteria_count;
  end if;
  return new;
end;
$$;

create trigger student_answers_grade before insert on public.student_answers
  for each row execute function private.grade_student_answer();

create function private.apply_student_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.practice_sessions s
     set answered_items = s.answered_items + 1,
         correct_items = s.correct_items + new.is_correct::int,
         status = case when s.answered_items + 1 >= s.total_items then 'completed' else s.status end,
         completed_at = case when s.answered_items + 1 >= s.total_items then now() end
   where s.id = new.session_id and s.user_id = new.user_id;

  insert into public.study_statistics as t (user_id, study_date, answers_total, answers_correct)
  values (new.user_id, private.israel_today(), 1, new.is_correct::int)
  on conflict (user_id, study_date) do update
     set answers_total = t.answers_total + 1,
         answers_correct = t.answers_correct + excluded.answers_correct;
  return null;
end;
$$;

create trigger student_answers_apply after insert on public.student_answers
  for each row execute function private.apply_student_answer();

create function private.stamp_lesson_progress()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    new.completed_at := case
      when tg_op = 'UPDATE' and old.status = 'completed' then old.completed_at else now() end;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger learning_progress_stamp before insert or update on public.learning_progress
  for each row execute function private.stamp_lesson_progress();

-- Keeps the count of the day on which a lesson was completed, also when that is undone.
create function private.count_completed_lesson()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then
    insert into public.study_statistics as t (user_id, study_date, lessons_completed)
    values (new.user_id, private.israel_today(), 1)
    on conflict (user_id, study_date) do update
       set lessons_completed = t.lessons_completed + 1;
  elsif tg_op = 'UPDATE' and old.status = 'completed' and new.status <> 'completed' then
    update public.study_statistics t
       set lessons_completed = greatest(0, t.lessons_completed - 1)
     where t.user_id = new.user_id
       and t.study_date = (old.completed_at at time zone 'Asia/Jerusalem')::date;
  end if;
  return null;
end;
$$;

create trigger learning_progress_count after insert or update on public.learning_progress
  for each row execute function private.count_completed_lesson();

-- Adds study time for the signed-in student. A heartbeat can never add more time than
-- really passed since the previous one, so two open tabs do not count twice.
create function public.record_study_time(p_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  student uuid := (select auth.uid());
begin
  if student is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_seconds is null or p_seconds not between 1 and 120 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;

  insert into public.study_statistics as t (user_id, study_date, study_seconds, last_heartbeat_at)
  values (student, private.israel_today(), p_seconds, now())
  on conflict (user_id, study_date) do update
     set study_seconds = least(86400, t.study_seconds + least(
           p_seconds,
           coalesce(floor(extract(epoch from now() - t.last_heartbeat_at))::int, p_seconds))),
         last_heartbeat_at = now();
end;
$$;

-- Average grade per chapter. Flashcards are left out: they measure recall, not answers.
create view public.chapter_mastery with (security_invoker = true) as
  select a.user_id, q.chapter_id, round(avg(a.score))::int as mastery, count(*)::int as answers
    from public.student_answers a
    join public.practice_questions q on q.id = a.question_id
   group by a.user_id, q.chapter_id;

-- Average grade per week. Weeks start on Sunday, in Israel time.
create view public.weekly_grades with (security_invoker = true) as
  select g.user_id, g.week_start, round(avg(g.score))::int as grade, count(*)::int as answers
    from (
      select a.user_id, a.score,
             (a.created_at at time zone 'Asia/Jerusalem')::date
               - extract(dow from a.created_at at time zone 'Asia/Jerusalem')::int as week_start
        from public.student_answers a
       where a.question_id is not null
    ) g
   group by g.user_id, g.week_start;

alter table public.learning_progress enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.student_answers enable row level security;
alter table public.study_statistics enable row level security;

create policy "Students read their own progress" on public.learning_progress
  for select to authenticated using (user_id = (select auth.uid()));
-- The lesson has to be one that the student can see: the subquery runs under their RLS.
create policy "Students start their own progress" on public.learning_progress
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.lessons l where l.id = lesson_id)
  );
create policy "Students update their own progress" on public.learning_progress
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Students read their own sessions" on public.practice_sessions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students start their own sessions" on public.practice_sessions
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Students read their own answers" on public.student_answers
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students save their own answers" on public.student_answers
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Students read their own statistics" on public.study_statistics
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.learning_progress, public.practice_sessions, public.student_answers,
  public.study_statistics, public.chapter_mastery, public.weekly_grades to authenticated;
grant insert (user_id, lesson_id, status, last_position) on public.learning_progress to authenticated;
grant update (user_id, lesson_id, status, last_position) on public.learning_progress to authenticated;
grant insert (id, user_id, mode, total_items) on public.practice_sessions to authenticated;
grant insert (user_id, session_id, position, question_id, flashcard_id, selected_index,
  answer_text, met_criteria, known) on public.student_answers to authenticated;
grant execute on function public.record_study_time(integer) to authenticated;

grant all on public.learning_progress, public.practice_sessions, public.student_answers,
  public.study_statistics to service_role;
grant select on public.chapter_mastery, public.weekly_grades to service_role;
