-- Uploaded study materials: the private bucket and the rows that describe its files.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials', 'study-materials', false, 52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (mime_type in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png'
  )),
  size_bytes bigint not null check (size_bytes between 1 and 52428800),
  -- Always {user_id}/{document_id}.{extension}. Storage does not accept Hebrew in object
  -- names, so the original name is kept only in file_name.
  storage_path text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'needs_review', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uploaded_documents_path check (
    storage_path ~ ('^' || user_id::text || '/' || id::text || '\.(pdf|docx?|pptx|txt|jpe?g|png)$')
  ),
  constraint uploaded_documents_id_user_key unique (id, user_id)
);
create index uploaded_documents_user_idx on public.uploaded_documents (user_id, created_at desc);

create table public.document_processing_jobs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'needs_review', 'failed')),
  attempts smallint not null default 0 check (attempts >= 0),
  last_error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_processing_jobs_document_fkey foreign key (document_id, user_id)
    references public.uploaded_documents (id, user_id) on delete cascade
);
create index document_processing_jobs_document_idx
  on public.document_processing_jobs (document_id, created_at desc);
create index document_processing_jobs_user_idx on public.document_processing_jobs (user_id);
create index document_processing_jobs_open_idx on public.document_processing_jobs (created_at)
  where status in ('pending', 'processing');
-- One open job per document, so a double click cannot process a file twice.
create unique index document_processing_jobs_one_open_idx
  on public.document_processing_jobs (document_id) where status in ('pending', 'processing');

create trigger uploaded_documents_updated_at before update on public.uploaded_documents
  for each row execute function private.set_updated_at();
create trigger document_processing_jobs_updated_at before update on public.document_processing_jobs
  for each row execute function private.set_updated_at();

alter table public.uploaded_documents enable row level security;
alter table public.document_processing_jobs enable row level security;

create policy "Students read their own documents" on public.uploaded_documents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students add their own documents" on public.uploaded_documents
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students rename their own documents" on public.uploaded_documents
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students delete their own documents" on public.uploaded_documents
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Students read their own jobs" on public.document_processing_jobs
  for select to authenticated using (user_id = (select auth.uid()));

-- `status` is left out on purpose: only the server decides that a document was processed.
grant select, delete on public.uploaded_documents to authenticated;
grant insert (id, user_id, file_name, mime_type, size_bytes, storage_path)
  on public.uploaded_documents to authenticated;
grant update (file_name) on public.uploaded_documents to authenticated;
grant select on public.document_processing_jobs to authenticated;
grant all on public.uploaded_documents, public.document_processing_jobs to service_role;

-- The first folder of every object is its owner's id.
create policy "Students read their own files" on storage.objects
  for select to authenticated using (
    bucket_id = 'study-materials' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Students upload their own files" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'study-materials' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Students delete their own files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'study-materials' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
