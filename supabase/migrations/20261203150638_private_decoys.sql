-- Wrong answers for the song check, as "Title, Artist". Kept out of the code so nobody can look them up.
create table public.decoys (song text primary key);
alter table public.decoys enable row level security;
revoke all on public.decoys from anon, authenticated;
grant select on public.decoys to service_role;
