begin;
create table if not exists public.worker_shifts (
 id uuid primary key default gen_random_uuid(),
 worker_id uuid not null,
 worker_name text not null,
 shop_id text not null references public.shops(id),
 started_at timestamptz not null default now(),
 work_day date generated always as ((started_at at time zone 'Africa/Dar_es_Salaam')::date) stored,
 ended_at timestamptz check (ended_at >= started_at)
);
create unique index if not exists one_open_shift_per_day on public.worker_shifts(work_day,worker_id) where ended_at is null;
create index if not exists shifts_by_day on public.worker_shifts(work_day,started_at);
alter table public.worker_shifts enable row level security;
revoke all on public.worker_shifts from public,anon,authenticated;
grant select,insert,update on public.worker_shifts to service_role;
commit;
select count(*) as shifts,has_table_privilege('anon','public.worker_shifts','select') as public_read from public.worker_shifts;