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
