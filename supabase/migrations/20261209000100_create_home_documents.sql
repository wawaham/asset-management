begin;

create table if not exists public.home_documents (
  id uuid primary key,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text not null check (category in ('agreement', 'contract', 'receipt', 'loan', 'registration', 'other')),
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  expense_id uuid,
  created_at timestamptz not null default now()
);

alter table public.home_documents enable row level security;
revoke all on public.home_documents from public, anon, authenticated;
grant select, delete on public.home_documents to authenticated;
grant insert (id, title, category, file_name, content_type, byte_size, expense_id),
  update (title, category, expense_id) on public.home_documents to authenticated;

drop policy if exists "Planning members manage home documents" on public.home_documents;
create policy "Planning members manage home documents" on public.home_documents
  for all to authenticated
  using (exists (select 1 from public.planning_members where user_id = (select auth.uid())))
  with check (exists (select 1 from public.planning_members where user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('home-documents-private', 'home-documents-private', false, 6291456,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Guard this bucket even if a different permissive Storage policy is added later.
drop policy if exists "Home files block anonymous access" on storage.objects;
create policy "Home files block anonymous access" on storage.objects
  as restrictive for all to anon
  using (bucket_id <> 'home-documents-private')
  with check (bucket_id <> 'home-documents-private');

drop policy if exists "Home files require planning membership" on storage.objects;
create policy "Home files require planning membership" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'home-documents-private' or exists (select 1 from public.planning_members where user_id = (select auth.uid())))
  with check (bucket_id <> 'home-documents-private' or exists (select 1 from public.planning_members where user_id = (select auth.uid())));

drop policy if exists "Planning members read home files" on storage.objects;
create policy "Planning members read home files" on storage.objects
  for select to authenticated using (bucket_id = 'home-documents-private');

drop policy if exists "Planning members add home files" on storage.objects;
create policy "Planning members add home files" on storage.objects
  for insert to authenticated with check (bucket_id = 'home-documents-private');

drop policy if exists "Planning members remove home files" on storage.objects;
create policy "Planning members remove home files" on storage.objects
  for delete to authenticated using (bucket_id = 'home-documents-private');

create table if not exists public.home_document_attachments (
  id uuid primary key,
  document_id uuid not null references public.home_documents(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  upload_order smallint not null check (upload_order between 1 and 10),
  created_at timestamptz not null default now()
);
create index if not exists home_document_attachments_document_idx on public.home_document_attachments(document_id);

alter table public.home_document_attachments enable row level security;
revoke all on public.home_document_attachments from public, anon, authenticated;
grant select on public.home_document_attachments to authenticated;
grant insert (id, document_id, file_name, content_type, byte_size, upload_order)
  on public.home_document_attachments to authenticated;

drop policy if exists "Planning members read home attachments" on public.home_document_attachments;
create policy "Planning members read home attachments" on public.home_document_attachments for select to authenticated
  using (exists (select 1 from public.planning_members where user_id = (select auth.uid())));
drop policy if exists "Planning members add home attachments" on public.home_document_attachments;
create policy "Planning members add home attachments" on public.home_document_attachments for insert to authenticated
  with check (exists (select 1 from public.planning_members where user_id = (select auth.uid())));

create or replace function public.save_home_document_files(p_id uuid, p_create boolean, p_fields jsonb, p_files jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  first_file jsonb := p_files -> 0;
  document_row public.home_documents;
begin
  if jsonb_typeof(p_files) is distinct from 'array' then
    raise exception 'Files must be an array';
  end if;
  if jsonb_array_length(p_files) > 10 or (p_create and first_file is null) then
    raise exception 'Invalid file count';
  end if;

  if p_create then
    insert into public.home_documents(id, title, category, expense_id, file_name, content_type, byte_size)
      values (p_id, p_fields ->> 'title', p_fields ->> 'category', (p_fields ->> 'expense_id')::uuid,
        first_file ->> 'file_name', first_file ->> 'content_type', (first_file ->> 'byte_size')::int)
      returning * into document_row;
  else
    update public.home_documents
      set title = p_fields ->> 'title', category = p_fields ->> 'category', expense_id = (p_fields ->> 'expense_id')::uuid
      where id = p_id returning * into document_row;
    if not found then
      raise exception 'Document not available';
    end if;
  end if;

  insert into public.home_document_attachments(id, document_id, file_name, content_type, byte_size, upload_order)
    select (file ->> 'id')::uuid, p_id, file ->> 'file_name', file ->> 'content_type', (file ->> 'byte_size')::int, ord
    from jsonb_array_elements(p_files) with ordinality as files(file, ord)
    where not p_create or ord > 1;

  return to_jsonb(document_row) || jsonb_build_object('additional_files', (
    select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at, a.upload_order, a.id), '[]'::jsonb)
    from public.home_document_attachments a where a.document_id = p_id
  ));
end;
$$;

revoke execute on function public.save_home_document_files(uuid, boolean, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_home_document_files(uuid, boolean, jsonb, jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
