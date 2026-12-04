begin;

create table if not exists public.wedding_document_attachments (
  id uuid primary key,
  document_id uuid not null references public.wedding_documents(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  upload_order smallint not null check (upload_order between 1 and 10),
  created_at timestamptz not null default now()
);
create index if not exists wedding_document_attachments_document_idx on public.wedding_document_attachments(document_id);

alter table public.wedding_document_attachments enable row level security;
revoke all on public.wedding_document_attachments from public, anon, authenticated;
grant select on public.wedding_document_attachments to authenticated;
grant insert (id, document_id, file_name, content_type, byte_size, upload_order)
  on public.wedding_document_attachments to authenticated;

drop policy if exists "Planning members read attachments" on public.wedding_document_attachments;
create policy "Planning members read attachments" on public.wedding_document_attachments for select to authenticated
  using (exists (select 1 from public.planning_members where user_id = (select auth.uid())));
drop policy if exists "Planning members add attachments" on public.wedding_document_attachments;
create policy "Planning members add attachments" on public.wedding_document_attachments for insert to authenticated
  with check (exists (select 1 from public.planning_members where user_id = (select auth.uid())));

create or replace function public.save_wedding_document_files(p_id uuid, p_create boolean, p_fields jsonb, p_files jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  first_file jsonb := p_files -> 0;
  document_row public.wedding_documents;
begin
  if jsonb_typeof(p_files) is distinct from 'array' then
    raise exception 'Files must be an array';
  end if;
  if jsonb_array_length(p_files) > 10 or (p_create and first_file is null) then
    raise exception 'Invalid file count';
  end if;

  if p_create then
    insert into public.wedding_documents(id, title, category, expense_id, file_name, content_type, byte_size)
      values (p_id, p_fields ->> 'title', p_fields ->> 'category', (p_fields ->> 'expense_id')::uuid,
        first_file ->> 'file_name', first_file ->> 'content_type', (first_file ->> 'byte_size')::int)
      returning * into document_row;
  else
    update public.wedding_documents
      set title = p_fields ->> 'title', category = p_fields ->> 'category', expense_id = (p_fields ->> 'expense_id')::uuid
      where id = p_id returning * into document_row;
    if not found then
      raise exception 'Document not available';
    end if;
  end if;

  insert into public.wedding_document_attachments(id, document_id, file_name, content_type, byte_size, upload_order)
    select (file ->> 'id')::uuid, p_id, file ->> 'file_name', file ->> 'content_type', (file ->> 'byte_size')::int, ord
    from jsonb_array_elements(p_files) with ordinality as files(file, ord)
    where not p_create or ord > 1;

  return to_jsonb(document_row) || jsonb_build_object('additional_files', (
    select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at, a.upload_order, a.id), '[]'::jsonb)
    from public.wedding_document_attachments a where a.document_id = p_id
  ));
end;
$$;

revoke execute on function public.save_wedding_document_files(uuid, boolean, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_wedding_document_files(uuid, boolean, jsonb, jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
