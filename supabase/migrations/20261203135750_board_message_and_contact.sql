do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid='public.boards'::regclass and contype='c' and pg_get_constraintdef(oid) like '%open\\.spotify%' loop
    execute format('alter table public.boards drop constraint %I', c);
  end loop; end $$;
alter table public.boards rename column link to contact;
alter table public.boards add constraint boards_contact_length check (char_length(contact) between 3 and 60);
alter table public.boards add column message text not null default 'Are you my lost audio twin?';
