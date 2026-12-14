-- Run in the Supabase SQL editor as the project owner.
begin;
create table if not exists public.jenga_state (id integer primary key, records jsonb not null);
alter table public.jenga_state enable row level security;
revoke all on public.jenga_state from anon, authenticated, public;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('business-logos','business-logos',true,2097152,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types, public=true;
drop policy if exists "Owners upload business logos" on storage.objects;
create policy "Owners upload business logos" on storage.objects for insert to authenticated
with check (bucket_id='business-logos' and (auth.jwt()->'app_metadata'->>'role')='admin');
commit;
