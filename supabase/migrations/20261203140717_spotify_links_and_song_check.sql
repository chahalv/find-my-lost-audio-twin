alter table public.boards drop constraint boards_contact_length;
alter table public.boards rename column contact to profile;
alter table public.boards alter column profile drop not null;
alter table public.boards add column playlist text;
alter table public.boards add constraint boards_profile_link check (profile ~ '^https://open\.spotify\.com/user/[A-Za-z0-9._%-]{1,100}$');
alter table public.boards add constraint boards_playlist_link check (playlist ~ '^https://open\.spotify\.com/playlist/[A-Za-z0-9]{1,100}$');
