create extension if not exists vector
with schema extensions;

-- Folder management
create table public.folders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id)
        on delete cascade,
    name text not null,
    created_at timestamptz default now()
);

-- File metadata
create table public.files (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id)
        on delete cascade,
    folder_id uuid references public.folders(id)
        on delete set null,
    name text not null,
    storage_path text not null unique,
    mime_type text,
    size bigint not null check (size >= 0),
    file_hash text not null,
    summary text,
    category text,
    tags text[] default '{}',
    suggested_folder text,
    deleted_at timestamptz,
    created_at timestamptz default now(),
    unique(user_id, file_hash)
);

-- AI document embeddings
create table public.document_chunks (
    id uuid primary key default gen_random_uuid(),
    file_id uuid not null references public.files(id)
        on delete cascade,
    content text not null,
    embedding extensions.vector(1536)
);

-- Database indexes
create index files_user_idx
on public.files(user_id);

create index chunks_file_idx
on public.document_chunks(file_id);

-- Enable Row Level Security
alter table public.folders enable row level security;
alter table public.files enable row level security;
alter table public.document_chunks enable row level security;

-- Explicit API permissions
grant usage on schema public to authenticated;

grant select, insert, update, delete
on public.folders,
   public.files,
   public.document_chunks
to authenticated;

-- Folder security
create policy "Users manage own folders"
on public.folders
for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- File security
create policy "Users manage own files"
on public.files
for all to authenticated
using (auth.uid() = user_id)
with check (
    auth.uid() = user_id
    and split_part(storage_path, '/', 1)
        = auth.uid()::text
    and (
        folder_id is null
        or exists (
            select 1 from public.folders f
            where f.id = folder_id
            and f.user_id = auth.uid()
        )
    )
);

-- AI document security
create policy "Users manage own document chunks"
on public.document_chunks
for all to authenticated
using (
    exists (
        select 1 from public.files
        where files.id = document_chunks.file_id
        and files.user_id = auth.uid()
    )
)
with check (
    exists (
        select 1 from public.files
        where files.id = document_chunks.file_id
        and files.user_id = auth.uid()
    )
);