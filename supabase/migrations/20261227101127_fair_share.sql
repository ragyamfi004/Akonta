-- Fair share: one shop, by accident or on purpose, can't slow the database down or fill it up for everyone else.
-- Nothing here touches a shop's records. A phone that is told "wait" or "full" keeps every record and carries on selling.

-- The limits, in one place. To change one for everybody: update private.limits set space = 100000000;
create table private.limits (
  only_row boolean primary key default true check (only_row),
  burst real not null default 300,       -- requests one person may make in a rush (a big book arriving on a new phone)
  per_second real not null default 2,    -- and how fast that allowance fills up again. A phone normally makes one or two a minute
  space bigint not null default 50000000, -- how much one shop may store, about 50 MB: well over 100,000 usual records
  photos int not null default 300        -- pictures per shop, each at most 200 KB
);
insert into private.limits default values;

-- ---------- requests: a token bucket ----------
-- Each person has a bucket of tokens. A request takes one out, and time pours them back in, never above the brim.
-- Counted per person and not per shop, so asking for somebody else's shop uses up your own bucket, not theirs.
-- "Unlogged" makes the counting cheap: after a crash the buckets simply start full again.
create unlogged table private.buckets (
  user_id uuid primary key references auth.users on delete cascade,
  tokens real not null,
  at timestamptz not null
) with (fillfactor = 50); -- room to rewrite a line in place, since these change all the time

create function private.take_token() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); l private.limits; t real;
begin
  if me is null then return; end if; -- nobody is signed in: the shop rules turn them away
  select * into l from private.limits;
  insert into private.buckets as b (user_id, tokens, at)
    select u.id, l.burst - 1, clock_timestamp() from auth.users u where u.id = me -- a deleted account has no bucket, and no shop either
    on conflict (user_id) do update set at = excluded.at,
      tokens = least(l.burst, b.tokens + greatest(0, extract(epoch from excluded.at - b.at)) * l.per_second) - 1
    returning tokens into t;
  -- the API turns PT429 into the web's own answer for this, "429 Too Many Requests"
  if t < 0 then raise exception 'Too many requests. Wait a little' using errcode = 'PT429'; end if;
end $$;

-- ---------- storage ----------
create table private.usage (
  shop_id uuid primary key references public.shops on delete cascade,
  bytes bigint not null default 0,
  space bigint -- only for a shop that was given its own limit
) with (fillfactor = 50);

-- Runs after a record is really saved, so sending the same list twice isn't counted twice.
-- 200 is roughly what a record costs besides its details: its id, numbers and places in the indexes.
create function private.count_space() returns trigger
language plpgsql security definer set search_path = '' as $$
declare more bigint := octet_length(new.data::text); used bigint; own bigint;
begin
  if tg_op = 'INSERT' then more := more + 200; else more := more - octet_length(old.data::text); end if;
  if more = 0 then return null; end if;
  insert into private.usage as u (shop_id, bytes) values (new.shop_id, more)
    on conflict (shop_id) do update set bytes = u.bytes + excluded.bytes
    returning bytes, space into used, own;
  -- making a record smaller, or deleting it, always works
  if more > 0 and used > coalesce(own, (select l.space from private.limits l)) then
    raise exception 'This shop''s online copy is full' using errcode = 'PT413';
  end if;
  return null;
end $$;

-- On the tables themselves, not in push(), so writing to a table directly is counted too
do $$ declare t text; begin
  foreach t in array array['customers', 'items', 'sales', 'payments', 'settings', 'history', 'stock_moves'] loop
    execute format('create trigger count_space_new after insert on public.%I for each row execute function private.count_space()', t);
    if t not in ('history', 'stock_moves') then
      execute format('create trigger count_space_change after update on public.%I for each row when (old.data is distinct from new.data) execute function private.count_space()', t);
    end if;
  end loop;
end $$;

-- what the shops already here are using
insert into private.usage (shop_id, bytes)
  select r.shop_id, sum(octet_length(r.data::text) + 200) from (
    select shop_id, data from public.customers union all select shop_id, data from public.items
    union all select shop_id, data from public.sales union all select shop_id, data from public.payments
    union all select shop_id, data from public.settings union all select shop_id, data from public.history
    union all select shop_id, data from public.stock_moves) r
  group by r.shop_id;

-- Pictures: the app doesn't send any yet, but the door is there, so it gets a limit too
create function private.room_for_photo(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < (select l.photos from private.limits l) from storage.objects o
  where o.bucket_id = 'photos' and (storage.foldername(o.name))[1] = folder;
$$;
create policy "shop photos: a limit" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'photos' or private.room_for_photo((storage.foldername(name))[1]));

-- ---------- the two calls take a token first ----------
alter function public.push(uuid, jsonb) rename to save_changes;
alter function public.save_changes(uuid, jsonb) set schema private;
create function public.push(shop uuid, changes jsonb) returns bigint
language sql volatile security invoker set search_path = '' as $$
  select private.take_token();
  select private.save_changes(shop, changes);
$$;

alter function public.pull(uuid, bigint, int) rename to read_news;
alter function public.read_news(uuid, bigint, int) set schema private;
create function public.pull(shop uuid, since bigint default 0, most int default 500)
returns table (store text, id text, data jsonb, deleted boolean, qty numeric, seq bigint)
language sql volatile security invoker set search_path = '' as $$
  select private.take_token();
  select * from private.read_news(shop, since, most);
$$;

alter table private.limits enable row level security;
alter table private.buckets enable row level security;
alter table private.usage enable row level security;
revoke all on private.limits, private.buckets, private.usage from public, anon, authenticated;
revoke all on function private.take_token(), private.count_space(), private.room_for_photo(text) from public, anon, authenticated;
grant execute on function private.take_token(), private.room_for_photo(text) to authenticated;
revoke all on function public.push(uuid, jsonb), public.pull(uuid, bigint, int) from public, anon;
grant execute on function public.push(uuid, jsonb), public.pull(uuid, bigint, int) to authenticated;
