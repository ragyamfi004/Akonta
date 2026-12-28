-- Accounts: who may create one, and deleting one.

-- While Akontaa is being tested, only invited people can create an account. The database checks this itself,
-- so finding the testers' link, or the app's key, isn't enough. Nobody outside can read or change the list.
create table private.testers (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  added_at timestamptz not null default now()
);
create table private.launch (only_row boolean primary key default true check (only_row), open_to_all boolean not null default false);
insert into private.launch default values;
alter table private.testers enable row level security;
alter table private.launch enable row level security;
revoke all on private.testers, private.launch from public, anon, authenticated;

create function private.check_invited() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select l.open_to_all from private.launch l) or exists (select 1 from private.testers t where t.email = lower(btrim(new.email))) then return new; end if;
  raise exception 'Not invited yet' using errcode = '42501';
end $$;
revoke all on function private.check_invited() from public, anon, authenticated;
create trigger only_invited before insert or update of email on auth.users for each row execute function private.check_invited();

-- Deleting an account removes the person and every shop that is only theirs, with everything in it, for good.
-- The app asks twice before calling this.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.shops s where exists (select 1 from public.members m where m.shop_id = s.id and m.user_id = me)
    and not exists (select 1 from public.members m where m.shop_id = s.id and m.user_id <> me);
  delete from auth.users where id = me; -- their place in any shared shop goes with them
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
