-- Oral examination history. Students can read everything about their own examinations.
-- Questions, evaluations and reports are written by the server, because a student must
-- not be able to grade themselves. The voice examiner is built in a later phase.

create table public.oral_examinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed', 'abandoned')),
  duration_minutes smallint not null check (duration_minutes between 1 and 120),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint oral_examinations_ended check ((status = 'in_progress') = (ended_at is null)),
  constraint oral_examinations_id_user_key unique (id, user_id)
);
create index oral_examinations_user_idx on public.oral_examinations (user_id, started_at desc);

create table public.examination_questions (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null,
  user_id uuid not null references public.users (id) on delete cascade,
  chapter_id text references public.curriculum_chapters (id) on delete set null,
  -- Set when this is a follow-up to an earlier question.
  parent_question_id uuid references public.examination_questions (id) on delete cascade,
  position smallint not null check (position >= 0),
  prompt text not null check (char_length(prompt) > 0),
  created_at timestamptz not null default now(),
  constraint examination_questions_position_key unique (examination_id, position),
  constraint examination_questions_identity_key unique (id, examination_id, user_id),
  constraint examination_questions_exam_fkey foreign key (examination_id, user_id)
    references public.oral_examinations (id, user_id) on delete cascade
);
create index examination_questions_user_idx on public.examination_questions (user_id);
create index examination_questions_chapter_idx on public.examination_questions (chapter_id);
create index examination_questions_parent_idx on public.examination_questions (parent_question_id);

create table public.examination_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique,
  examination_id uuid not null,
  user_id uuid not null references public.users (id) on delete cascade,
  transcript text not null check (char_length(transcript) <= 20000),
  duration_seconds integer check (duration_seconds >= 0),
  score smallint check (score between 0 and 100),
  -- Structured feedback: what was right, wrong and missing.
  evaluation jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint examination_answers_question_fkey foreign key (question_id, examination_id, user_id)
    references public.examination_questions (id, examination_id, user_id) on delete cascade
);
create index examination_answers_exam_idx on public.examination_answers (examination_id);
create index examination_answers_user_idx on public.examination_answers (user_id);

create table public.examination_reports (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null unique,
  user_id uuid not null references public.users (id) on delete cascade,
  overall_score smallint not null check (overall_score between 0 and 100),
  category_scores jsonb not null default '{}' check (jsonb_typeof(category_scores) = 'object'),
  summary text not null default '',
  strengths text[] not null default '{}',
  weaknesses text[] not null default '{}',
  recommendations text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint examination_reports_exam_fkey foreign key (examination_id, user_id)
    references public.oral_examinations (id, user_id) on delete cascade
);
create index examination_reports_user_idx on public.examination_reports (user_id, created_at desc);

create trigger oral_examinations_updated_at before update on public.oral_examinations
  for each row execute function private.set_updated_at();
create trigger examination_answers_updated_at before update on public.examination_answers
  for each row execute function private.set_updated_at();
create trigger examination_reports_updated_at before update on public.examination_reports
  for each row execute function private.set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array[
    'oral_examinations', 'examination_questions', 'examination_answers', 'examination_reports'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own examinations" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;
