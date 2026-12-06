insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'user-files',
    'user-files',
    false,
    4194304,
    array[
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'text/csv',
        'image/jpeg',
        'image/png'
    ]
)
on conflict (id) do nothing;

create policy "Users manage own storage"
on storage.objects
for all to authenticated
using (
    bucket_id = 'user-files'
    and (storage.foldername(name))[1]
        = auth.uid()::text
)
with check (
    bucket_id = 'user-files'
    and (storage.foldername(name))[1]
        = auth.uid()::text
);