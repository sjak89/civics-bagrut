-- Learning content. `owner_id` null means shared curriculum that every student sees;
-- a user id means content that is private to that student (for example, lessons that
-- are generated from their own documents). Students can read content, never write it.

create table public.curriculum_chapters (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  owner_id uuid references public.users (id) on delete cascade,
  position integer not null check (position > 0),
  icon text not null default 'layers' check (
    icon in ('scroll', 'flag', 'star', 'users', 'vote', 'heart', 'scale', 'shield',
             'columns', 'landmark', 'gavel', 'layers')
  ),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint curriculum_chapters_position_key unique nulls not distinct (owner_id, position)
    deferrable initially immediate
);

create table public.lessons (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  chapter_id text not null references public.curriculum_chapters (id) on delete cascade,
  owner_id uuid references public.users (id) on delete cascade,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 200),
  estimated_minutes smallint not null check (estimated_minutes between 1 and 240),
  -- Structured lesson body. Null until the lesson is written.
  content jsonb,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_position_key unique nulls not distinct (chapter_id, owner_id, position)
    deferrable initially immediate
);
create index lessons_owner_id_idx on public.lessons (owner_id) where owner_id is not null;

create table public.concepts (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  chapter_id text not null references public.curriculum_chapters (id) on delete cascade,
  lesson_id text references public.lessons (id) on delete set null,
  owner_id uuid references public.users (id) on delete cascade,
  term text not null check (char_length(term) between 1 and 200),
  definition text not null check (char_length(definition) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index concepts_chapter_id_idx on public.concepts (chapter_id);
create index concepts_lesson_id_idx on public.concepts (lesson_id);
create index concepts_owner_id_idx on public.concepts (owner_id) where owner_id is not null;

create table public.flashcards (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  chapter_id text not null references public.curriculum_chapters (id) on delete cascade,
  concept_id text references public.concepts (id) on delete set null,
  owner_id uuid references public.users (id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 200),
  front text not null check (char_length(front) > 0),
  back text not null check (char_length(back) > 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index flashcards_chapter_id_idx on public.flashcards (chapter_id);
create index flashcards_concept_id_idx on public.flashcards (concept_id);
create index flashcards_owner_id_idx on public.flashcards (owner_id) where owner_id is not null;

create table public.practice_questions (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  chapter_id text not null references public.curriculum_chapters (id) on delete cascade,
  concept_id text references public.concepts (id) on delete set null,
  owner_id uuid references public.users (id) on delete cascade,
  question_type text not null check (question_type in ('multiple-choice', 'open')),
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  topic text not null check (char_length(topic) between 1 and 200),
  prompt text not null check (char_length(prompt) > 0),
  -- Multiple choice.
  options text[],
  correct_index smallint,
  explanation text,
  -- Open questions.
  criteria text[],
  model_answer text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_questions_shape check (
    case question_type
      when 'multiple-choice' then
        coalesce(cardinality(options), 0) between 2 and 6
        and correct_index is not null
        and correct_index between 0 and cardinality(options) - 1
        and explanation is not null
      else
        coalesce(cardinality(criteria), 0) between 1 and 12 and model_answer is not null
    end
  )
);
create index practice_questions_chapter_id_idx on public.practice_questions (chapter_id);
create index practice_questions_type_idx on public.practice_questions (question_type)
  where is_published;
create index practice_questions_concept_id_idx on public.practice_questions (concept_id);
create index practice_questions_owner_id_idx on public.practice_questions (owner_id)
  where owner_id is not null;

do $$
declare
  t text;
begin
  foreach t in array array[
    'curriculum_chapters', 'lessons', 'concepts', 'flashcards', 'practice_questions'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row
         execute function private.set_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read shared and own content" on public.%I
         for select to authenticated
         using (owner_id is null or owner_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;
