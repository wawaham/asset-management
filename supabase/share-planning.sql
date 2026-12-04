begin;

create table if not exists public.planning_members (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.shared_planning_documents (
  kind text primary key check (kind in ('home_budget', 'wedding_guests')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision integer not null default 1 check (revision > 0),
  budget_choices jsonb not null default '{}'::jsonb
);

alter table public.planning_members enable row level security;
alter table public.shared_planning_documents enable row level security;
revoke all on public.planning_members, public.shared_planning_documents from public, anon, authenticated;
grant select on public.planning_members, public.shared_planning_documents to authenticated;
grant update (data, revision) on public.shared_planning_documents to authenticated;

drop policy if exists "Read own planning membership" on public.planning_members;
create policy "Read own planning membership" on public.planning_members
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Shared planning for members" on public.shared_planning_documents;
create policy "Shared planning for members" on public.shared_planning_documents
  for all to authenticated
  using (exists (select 1 from public.planning_members where user_id = (select auth.uid())))
  with check (exists (select 1 from public.planning_members where user_id = (select auth.uid())));

do $$
declare
  inwoong_email constant text := 'inwoong@example.invalid';
  woonjung_email constant text := 'woonjung@example.invalid';
  inwoong_id uuid;
  woonjung_id uuid;
  inwoong_budget jsonb;
  woonjung_budget jsonb;
  merged_budget jsonb;
  parent_estimates jsonb;
  wedding_cash_spent jsonb;
  choices jsonb;
  ledger_key text;
begin
  select id into strict inwoong_id from auth.users where lower(email) = lower(trim(inwoong_email));
  select id into strict woonjung_id from auth.users where lower(email) = lower(trim(woonjung_email));
  if inwoong_id = woonjung_id then
    raise exception 'Enter two different existing accounts';
  end if;

  lock table public.planning_members in exclusive mode;
  if exists (select 1 from public.planning_members where user_id not in (inwoong_id, woonjung_id)) then
    raise exception 'Planning is already shared with a different account';
  end if;

  insert into public.planning_members (user_id) values (inwoong_id), (woonjung_id)
  on conflict do nothing;

  select data into inwoong_budget from public.planning_documents where user_id = inwoong_id and kind = 'home_budget';
  select data into woonjung_budget from public.planning_documents where user_id = woonjung_id and kind = 'home_budget';

  with amounts as (
    select coalesce(a.key, b.key) as key, nullif(a.value, '') as a, nullif(b.value, '') as b
    from jsonb_each_text(coalesce(inwoong_budget, '{}')) a
    full join jsonb_each_text(coalesce(woonjung_budget, '{}')) b on a.key = b.key
    where coalesce(a.key, b.key) not in ('weddingExpenses', 'weddingLedgerBudget', 'weddingGiftAllocations', 'weddingCashSpentByMonth', 'propertyChecklists')
  ), classified as (
    select *, a is not null and b is not null and a <> b as differs from amounts
  )
  select coalesce(jsonb_object_agg(key, coalesce(a, b)) filter (where not differs and coalesce(a, b) is not null), '{}'),
         coalesce(jsonb_object_agg(key, jsonb_build_array(a, b)) filter (where differs), '{}')
  into merged_budget, choices from classified;

  foreach ledger_key in array array['weddingExpenses', 'propertyChecklists'] loop
    select merged_budget || jsonb_build_object(ledger_key, coalesce(jsonb_agg(item order by source, position), '[]'))
    into merged_budget
    from (
      select distinct on (item->>'id') item, drafts.source, position
      from (values (1, inwoong_budget), (2, woonjung_budget)) as drafts(source, data)
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(data->ledger_key) = 'array' then data->ledger_key else '[]' end
      ) with ordinality as entries(item, position)
      where nullif(item->>'id', '') is not null
      order by item->>'id', drafts.source, position
    ) items;
  end loop;

  foreach ledger_key in array array['weddingLedgerBudget', 'weddingGiftAllocations'] loop
    if jsonb_typeof(inwoong_budget->ledger_key) = 'object' then
      merged_budget := merged_budget || jsonb_build_object(ledger_key, inwoong_budget->ledger_key);
    elsif jsonb_typeof(woonjung_budget->ledger_key) = 'object' then
      merged_budget := merged_budget || jsonb_build_object(ledger_key, woonjung_budget->ledger_key);
    end if;
  end loop;

  select coalesce(jsonb_object_agg(key, value), '{}') into wedding_cash_spent
  from (
    select distinct on (entry.key) entry.key, entry.value
    from (values (1, inwoong_budget), (2, woonjung_budget)) as drafts(source, data)
    cross join lateral jsonb_each(
      case when jsonb_typeof(data->'weddingCashSpentByMonth') = 'object' then data->'weddingCashSpentByMonth' else '{}' end
    ) entry
    order by entry.key, drafts.source
  ) monthly_cash;
  if wedding_cash_spent <> '{}'::jsonb then
    merged_budget := merged_budget || jsonb_build_object('weddingCashSpentByMonth', wedding_cash_spent);
  end if;

  insert into public.shared_planning_documents (kind, data, budget_choices)
  values ('home_budget', merged_budget, choices)
  on conflict (kind) do nothing;

  select coalesce(jsonb_object_agg(key, value), '{}') into parent_estimates
  from (
    select distinct on (entry.key) entry.key, entry.value
    from public.planning_documents p
    cross join lateral jsonb_each(
      case when jsonb_typeof(p.data->'parentGuestEstimates') = 'object' then p.data->'parentGuestEstimates' else '{}' end
    ) entry
    where p.kind = 'wedding_guests' and p.user_id in (inwoong_id, woonjung_id) and jsonb_typeof(entry.value) = 'object'
    order by entry.key, (p.user_id = inwoong_id) desc
  ) estimates;

  insert into public.shared_planning_documents (kind, data)
  select 'wedding_guests', jsonb_build_object('guests', coalesce(jsonb_agg(guest order by source, position), '[]'), 'parentGuestEstimates', parent_estimates)
  from (
    select distinct on (guest->>'id') guest, p.user_id as source, position
    from public.planning_documents p
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(p.data->'guests') = 'array' then p.data->'guests' else '[]' end
    ) with ordinality as entries(guest, position)
    where p.kind = 'wedding_guests' and p.user_id in (inwoong_id, woonjung_id) and guest ? 'id'
    order by guest->>'id', (p.user_id = inwoong_id) desc, position
  ) guests
  on conflict (kind) do nothing;
end $$;

notify pgrst, 'reload schema';
commit;
