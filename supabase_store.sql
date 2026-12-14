-- Current store schema. Run on a new project instead of the older direct-client scripts.
begin;
create table if not exists public.store_version(id int primary key check(id=1), revision bigint not null);
insert into public.store_version values(1,0) on conflict do nothing;
alter table public.store_version enable row level security;
revoke all on public.store_version from public,anon,authenticated;
grant select,update on public.store_version to service_role;

create or replace function public.store_tables() returns text[] language sql immutable as $$
  select array['shops','categories','products','customers','suppliers','sales','expenses',
    'transfers','purchases','stock_adjustments','proformas','delivery_notes','settings']
$$;

do $$
declare t text;
begin
  foreach t in array public.store_tables() loop
    execute format('create table if not exists public.%I (
      id text primary key,
      record jsonb not null check (jsonb_typeof(record)=''object'' and record->>''id''=id),
      seq bigint generated always as identity)',t);
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
  end loop;
end$$;

create table if not exists public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  name text not null,
  role text not null check(role in ('admin','manager','cashier')),
  shop_id text references public.shops(id),
  check(role='admin' or shop_id is not null)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public,anon,authenticated;
grant select,insert,update,delete on public.profiles to service_role;

create or replace function public.store_read(names text[]) returns jsonb
language plpgsql stable set search_path='' as $$
declare t text; rows_json jsonb; result jsonb;
begin
  select jsonb_build_object('revision',revision) into result from public.store_version where id=1;
  foreach t in array names loop
    if not (t=any(public.store_tables())) then raise exception 'Unknown collection'; end if;
    execute format('select coalesce(jsonb_agg(record order by seq desc),''[]''::jsonb) from public.%I',t) into rows_json;
    result:=result||jsonb_build_object(t,rows_json);
  end loop;
  return result;
end$$;

-- Update only the changed rows. A concurrent save forces the API to recompute from a new snapshot.
create or replace function public.store_write(expected bigint,changes jsonb) returns boolean
language plpgsql set search_path='' as $$
declare t text; patch jsonb;
begin
  update public.store_version set revision=revision+1 where id=1 and revision=expected;
  if not found then return false; end if;
  for t,patch in select * from jsonb_each(changes) loop
    if not (t=any(public.store_tables())) then raise exception 'Unknown collection'; end if;
    execute format('delete from public.%I where id in (select jsonb_array_elements_text($1))',t) using patch->'removed';
    execute format('insert into public.%I(id,record) select value->>''id'',value from jsonb_array_elements($1)
      on conflict(id) do update set record=excluded.record',t) using patch->'saved';
  end loop;
  return true;
end$$;
revoke execute on function public.store_read(text[]),public.store_write(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.store_read(text[]),public.store_write(bigint,jsonb) to service_role;
insert into public.shops(id,record) values('shop-main','{"id":"shop-main","name":"Main Store","active":true,"isMain":true,"type":"hardware"}') on conflict do nothing;
commit;
