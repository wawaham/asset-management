begin;

create table if not exists public.wedding_documents (
  id uuid primary key,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text not null check (category in ('contract', 'quote', 'receipt', 'other')),
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  expense_id uuid,
  created_at timestamptz not null default now()
);

alter table public.wedding_documents enable row level security;
revoke all on public.wedding_documents from public, anon, authenticated;
grant select, delete on public.wedding_documents to authenticated;
grant insert (id, title, category, file_name, content_type, byte_size, expense_id),
  update (title, category, expense_id) on public.wedding_documents to authenticated;

drop policy if exists "Planning members manage wedding documents" on public.wedding_documents;
create policy "Planning members manage wedding documents" on public.wedding_documents
  for all to authenticated
  using (exists (select 1 from public.planning_members where user_id = (select auth.uid())))
  with check (exists (select 1 from public.planning_members where user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wedding-documents-private', 'wedding-documents-private', false, 6291456,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Guard this bucket even if a different permissive Storage policy is added later.
drop policy if exists "Wedding files block anonymous access" on storage.objects;
create policy "Wedding files block anonymous access" on storage.objects
  as restrictive for all to anon
  using (bucket_id <> 'wedding-documents-private')
  with check (bucket_id <> 'wedding-documents-private');

drop policy if exists "Wedding files require planning membership" on storage.objects;
create policy "Wedding files require planning membership" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'wedding-documents-private' or exists (select 1 from public.planning_members where user_id = (select auth.uid())))
  with check (bucket_id <> 'wedding-documents-private' or exists (select 1 from public.planning_members where user_id = (select auth.uid())));

drop policy if exists "Planning members read wedding files" on storage.objects;
create policy "Planning members read wedding files" on storage.objects
  for select to authenticated using (bucket_id = 'wedding-documents-private');

drop policy if exists "Planning members add wedding files" on storage.objects;
create policy "Planning members add wedding files" on storage.objects
  for insert to authenticated with check (bucket_id = 'wedding-documents-private');

drop policy if exists "Planning members remove wedding files" on storage.objects;
create policy "Planning members remove wedding files" on storage.objects
  for delete to authenticated using (bucket_id = 'wedding-documents-private');

notify pgrst, 'reload schema';
commit;
