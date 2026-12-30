-- Accounts can be opened with a phone number as well as an email. While Akontaa is being tested, both must be invited.
-- Numbers are kept the way the sign-in service keeps them: country code first, no plus and no spaces (233241234567).
create table private.tester_phones (
  phone text primary key check (phone ~ '^233[25][0-9]{8}$'),
  added_at timestamptz not null default now()
);
alter table private.tester_phones enable row level security;
revoke all on private.tester_phones from public, anon, authenticated;

-- Every address on the account has to be invited, and there must be at least one. So an invited email can't bring in a
-- number that wasn't invited, or the other way round.
create or replace function private.check_invited() returns trigger
language plpgsql security definer set search_path = '' as $$
declare mail text := lower(btrim(coalesce(new.email, ''))); tel text := btrim(coalesce(new.phone, ''));
begin
  if (select l.open_to_all from private.launch l) then return new; end if;
  if tg_op = 'UPDATE' and new.email is not distinct from old.email and new.phone is not distinct from old.phone then return new; end if;
  if (mail <> '' or tel <> '')
    and (mail = '' or exists (select 1 from private.testers t where t.email = mail))
    and (tel = '' or exists (select 1 from private.tester_phones t where t.phone = tel)) then return new; end if;
  raise exception 'Not invited yet' using errcode = '42501';
end $$;
revoke all on function private.check_invited() from public, anon, authenticated;
-- the trigger from 20261225000002 already covers new accounts and changed emails
create trigger only_invited_phone before update of phone on auth.users for each row execute function private.check_invited();
