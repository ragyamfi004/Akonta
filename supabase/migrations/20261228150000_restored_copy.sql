-- After an older copy of the database is put back, phones must notice. Each one believes its records are already online,
-- so without this the days since that copy was made would never come back.
--
-- Right after putting a copy back, run:  select private.mark_restored();
-- Every phone's next call is then refused with PT409. It asks claim_copy() what is there, compares the whole book, and sends
-- what is missing. Of two phones, the one that had seen the newest change decides how records that differ should look.
-- Counts need no deciding: phones now also fetch every stock change and send back the ones that are missing. Each has its
-- own name, so however many phones send it, it counts once.
create table private.copies (
  shop_id uuid primary key references public.shops on delete cascade,
  copy uuid not null default gen_random_uuid(), -- phones say which copy they know; a wrong answer means "look again"
  restore_id uuid not null,                     -- which time the database was put back
  healed_to bigint not null,                    -- the newest change any phone has brought back
  healed_by text                                -- and that phone, so it can ask twice when an answer is lost
);
alter table private.copies enable row level security;
revoke all on private.copies from public, anon, authenticated;

create function private.mark_restored() returns bigint
language plpgsql security definer set search_path = '' as $$
declare this uuid := gen_random_uuid(); n bigint;
begin
  delete from private.copies;
  insert into private.copies (shop_id, restore_id, healed_to) select s.id, this, s.last_seq from public.shops s;
  get diagnostics n = row_count;
  return n;
end $$;

-- A shop that was never put back has no line here, and its phones send no copy: both are null, so they agree
create function private.check_copy(shop uuid, copy uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.in_shop(shop) then return; end if; -- the shop rules turn strangers away, and this says nothing to them
  if (select c.copy from private.copies c where c.shop_id = check_copy.shop) is distinct from check_copy.copy then
    raise exception 'The online copy was put back' using errcode = 'PT409';
  end if;
end $$;

drop function public.push(uuid, jsonb);
create function public.push(shop uuid, changes jsonb, copy uuid default null) returns bigint
language sql volatile security invoker set search_path = '' as $$
  select private.take_token();
  select private.check_copy(shop, copy);
  select private.save_changes(shop, changes);
$$;
drop function public.pull(uuid, bigint, int);
create function public.pull(shop uuid, since bigint default 0, most int default 500, copy uuid default null)
returns table (store text, id text, data jsonb, deleted boolean, qty numeric, seq bigint)
language sql volatile security invoker set search_path = '' as $$
  select private.take_token();
  select private.check_copy(shop, copy);
  select * from private.read_news(shop, since, most);
$$;

-- A phone says how far it had seen (`upto`, with the restore that number belongs to, or `since` if it is a new one).
-- It hears which copy to use from now on, and whether it knows more than every phone before it.
create function public.claim_copy(shop uuid, since bigint, restore uuid, upto bigint, phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c private.copies; seen bigint; newest boolean;
begin
  perform private.take_token();
  if not private.in_shop(shop) then raise exception 'Not your shop' using errcode = '42501'; end if;
  if length(phone) > 40 then raise exception 'Too long'; end if;
  select * into c from private.copies x where x.shop_id = shop for update; -- two phones at once: one after the other
  if not found then return jsonb_build_object('copy', null); end if;
  seen := case when c.restore_id = restore then upto else claim_copy.since end;
  newest := coalesce(c.healed_by = phone, false);
  if seen > c.healed_to and not newest then
    newest := true;
    -- a new name for the copy: a phone that was still sending older records is stopped, and looks again
    update private.copies x set healed_to = seen, healed_by = phone, copy = gen_random_uuid() where x.shop_id = shop returning * into c;
  end if;
  return jsonb_build_object('copy', c.copy, 'restore', c.restore_id, 'upto', seen, 'newest', newest);
end $$;

-- news now includes the stock changes themselves
create or replace function private.read_news(shop uuid, since bigint default 0, most int default 500)
returns table (store text, id text, data jsonb, deleted boolean, qty numeric, seq bigint)
language sql stable security invoker set search_path = '' as $$
  select * from (
    select 'customers', r.id, r.data, r.deleted, null::numeric, r.seq from public.customers r where r.shop_id = shop and r.seq > since
    union all select 'items', r.id, r.data, r.deleted, r.qty, r.seq from public.items r where r.shop_id = shop and r.seq > since
    union all select 'sales', r.id, r.data, r.deleted, null, r.seq from public.sales r where r.shop_id = shop and r.seq > since
    union all select 'payments', r.id, r.data, r.deleted, null, r.seq from public.payments r where r.shop_id = shop and r.seq > since
    union all select 'settings', r.id, r.data, r.deleted, null, r.seq from public.settings r where r.shop_id = shop and r.seq > since
    union all select 'history', r.id, r.data, false, null, r.seq from public.history r where r.shop_id = shop and r.seq > since
    union all select 'stock_moves', r.id, r.data, false, null, r.seq from public.stock_moves r where r.shop_id = shop and r.seq > since
  ) as news (store, id, data, deleted, qty, seq)
  order by seq limit least(greatest(most, 1), 1000);
$$;

revoke all on function private.mark_restored(), private.check_copy(uuid, uuid) from public, anon, authenticated;
grant execute on function private.check_copy(uuid, uuid) to authenticated;
revoke all on function public.push(uuid, jsonb, uuid), public.pull(uuid, bigint, int, uuid), public.claim_copy(uuid, bigint, uuid, bigint, text) from public, anon;
grant execute on function public.push(uuid, jsonb, uuid), public.pull(uuid, bigint, int, uuid), public.claim_copy(uuid, bigint, uuid, bigint, text) to authenticated;
