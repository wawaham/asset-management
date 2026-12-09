begin;

create schema if not exists document_guard;
revoke all on schema document_guard from public, anon, authenticated;
grant usage on schema document_guard to authenticated;

create table if not exists document_guard.unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  origin_session uuid not null,
  reader_session uuid,
  bucket_id text not null check (bucket_id in ('home-documents-private', 'wedding-documents-private')),
  document_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  unique (user_id, origin_session, bucket_id, document_id)
);
alter table document_guard.unlocks enable row level security;
revoke all on document_guard.unlocks from public, anon, authenticated;
create index if not exists document_unlock_reader_idx on document_guard.unlocks(reader_session, bucket_id, document_id);

create or replace function public.begin_private_document_unlock(p_bucket text, p_document_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  person uuid := auth.uid();
  login_session uuid := (auth.jwt() ->> 'session_id')::uuid;
  unlock_id uuid;
begin
  if login_session is null or not exists (select 1 from public.planning_members where user_id = person) then
    raise exception 'Document unavailable' using errcode = '42501';
  end if;
  if not (case p_bucket
    when 'home-documents-private' then exists (select 1 from public.home_documents where id = p_document_id)
    when 'wedding-documents-private' then exists (select 1 from public.wedding_documents where id = p_document_id)
    else false end) then
    raise exception 'Document unavailable' using errcode = '42501';
  end if;
  insert into document_guard.unlocks(user_id, origin_session, bucket_id, document_id)
    values (person, login_session, p_bucket, p_document_id)
    on conflict (user_id, origin_session, bucket_id, document_id) do update
      set id = excluded.id, reader_session = null, created_at = excluded.created_at, expires_at = excluded.expires_at
    returning id into unlock_id;
  return unlock_id;
end;
$$;

create or replace function public.confirm_private_document_unlock(p_unlock uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  person uuid := auth.uid();
  login_session uuid := (auth.jwt() ->> 'session_id')::uuid;
begin
  update document_guard.unlocks u
    set reader_session = login_session, expires_at = now() + interval '5 minutes'
    where u.id = p_unlock and u.user_id = person and login_session <> u.origin_session
      and u.reader_session is null and u.expires_at > now()
      and exists (select 1 from public.planning_members where user_id = person)
      and coalesce(jsonb_path_exists(
        (select auth.jwt()),
        '$.amr[*] ? (@.method == "password" && @.timestamp >= $start && @.timestamp <= $finish)',
        jsonb_build_object('start', floor(extract(epoch from u.created_at)), 'finish', extract(epoch from now()) + 10)
      ), false);
  if not found then raise exception 'Document unavailable' using errcode = '42501'; end if;
end;
$$;

create or replace function public.close_private_document_unlock(p_unlock uuid)
returns void language sql security definer set search_path = '' as $$
  update document_guard.unlocks u set expires_at = now() where u.id = p_unlock and u.user_id = (select auth.uid())
    and u.reader_session = ((select auth.jwt()) ->> 'session_id')::uuid;
$$;

create or replace function document_guard.can_read(p_bucket text, p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from document_guard.unlocks u
    where u.user_id = (select auth.uid()) and u.reader_session = ((select auth.jwt()) ->> 'session_id')::uuid
      and u.bucket_id = p_bucket and u.document_id::text = split_part(p_path, '/', 1)
      and u.expires_at > now());
$$;

revoke execute on function public.begin_private_document_unlock(text, uuid),
  public.confirm_private_document_unlock(uuid), public.close_private_document_unlock(uuid),
  document_guard.can_read(text, text) from public, anon, authenticated;
grant execute on function public.begin_private_document_unlock(text, uuid),
  public.confirm_private_document_unlock(uuid), public.close_private_document_unlock(uuid),
  document_guard.can_read(text, text) to authenticated;

drop policy if exists "Confirm password to read private documents" on storage.objects;
create policy "Confirm password to read private documents" on storage.objects
  as restrictive for select to authenticated
  using (
    bucket_id not in ('home-documents-private', 'wedding-documents-private')
    -- Upload and deletion may need to select object metadata but never return file contents.
    or storage.allow_any_operation(array['object.upload', 'object.delete', 'object.delete_many'])
    or (
      storage.allow_only_operation('object.get_authenticated')
      and document_guard.can_read(bucket_id, name)
    )
  );

notify pgrst, 'reload schema';
commit;
