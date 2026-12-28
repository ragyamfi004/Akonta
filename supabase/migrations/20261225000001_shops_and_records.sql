-- Akontaa's online copy of each shop's debt book.
--
-- The phone stays the main copy. It sends its changes with push() and asks for news with pull().
-- Every record belongs to one shop, and the database refuses anyone who isn't in that shop,
-- whatever the app (or somebody pretending to be the app) asks for.

create schema if not exists private; -- helpers the outside world can't call by name

-- ---------- shops and the people in them ----------
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  last_seq bigint not null default 0 -- counts every change in the shop, so a phone can ask "what is new since 41?"
);

create table public.members (
  shop_id uuid not null references public.shops on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'owner' check (role in ('owner')), -- staff come later
  joined_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index members_user on public.members (user_id);

-- Is the person asking a member of this shop? Every rule below rests on this one question.
create function private.in_shop(shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.shop_id = shop and m.user_id = (select auth.uid()));
$$;

-- ---------- the records ----------
-- `data` is the record as the phone keeps it. The columns beside it are read out of `data` by the
-- database, so they can never disagree with it. A deleted record keeps its id but its details are wiped.

create table public.customers (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null,
  deleted boolean not null default false,
  seq bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id),
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  check (deleted or (data ->> 'id' = id and jsonb_typeof(data -> 'name') = 'string') is true)
);

create table public.items (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null,
  qty numeric not null default 0, -- always the total of stock_moves, never sent by a phone
  deleted boolean not null default false,
  seq bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id),
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  check (deleted or (data ->> 'id' = id and jsonb_typeof(data -> 'name') = 'string') is true),
  check (not data ?| array['qty', 'photo']) -- counts go in stock_moves, pictures in file storage
);

create table public.sales (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null,
  customer_id text generated always as (data ->> 'customerId') stored,
  price numeric generated always as ((data ->> 'price')::numeric) stored,
  sold_on text generated always as (data ->> 'soldOn') stored,
  deleted boolean not null default false,
  seq bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id),
  foreign key (shop_id, customer_id) references public.customers (shop_id, id), -- a sale always has its customer
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  check (deleted or (data ->> 'id' = id and customer_id is not null and price >= 0 and price < 'infinity'
    and sold_on ~ '^\d{4}-\d{2}-\d{2}$') is true)
);
create index sales_customer on public.sales (shop_id, customer_id);

create table public.payments (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null,
  sale_id text generated always as (data ->> 'saleId') stored,
  amount numeric generated always as ((data ->> 'amount')::numeric) stored,
  paid_on text generated always as (data ->> 'paidOn') stored,
  deleted boolean not null default false,
  seq bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id),
  foreign key (shop_id, sale_id) references public.sales (shop_id, id), -- no payment without its sale
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  check (deleted or (data ->> 'id' = id and sale_id is not null and amount > 0 and amount < 'infinity'
    and paid_on ~ '^\d{4}-\d{2}-\d{2}$') is true)
);
create index payments_sale on public.payments (shop_id, sale_id);

-- One record of shop settings per shop. The PIN and the backup password belong to one phone and are refused here.
create table public.settings (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (id = 'shop'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536 and not data ?| array['pin', 'backupLock', 'backupOpen']),
  deleted boolean not null default false check (not deleted),
  seq bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id)
);

-- Two lists that only ever grow: nobody can change or remove a line, not even the shop itself.
create table public.history (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8192),
  seq bigint not null default 0,
  primary key (shop_id, id)
);

-- Stock goes up and down by amounts (+20 delivered, -1 sold). Two phones selling offline both count.
create table public.stock_moves (
  shop_id uuid not null references public.shops on delete cascade,
  id text not null check (length(id) between 1 and 40),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8192),
  item_id text generated always as (data ->> 'itemId') stored not null,
  change numeric generated always as ((data ->> 'change')::numeric) stored not null check (change <> 0 and abs(change) < 1e9),
  seq bigint not null default 0,
  primary key (shop_id, id),
  foreign key (shop_id, item_id) references public.items (shop_id, id)
);
create index stock_moves_item on public.stock_moves (shop_id, item_id);

-- ---------- numbering the changes ----------
-- Counting locks the shop's row until the change is saved, so numbers appear in order and
-- a phone that has seen number 41 can't miss a slower change that would have been number 40.
create function private.number_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.shops set last_seq = last_seq + 1 where id = new.shop_id returning last_seq into new.seq;
  return new;
end $$;
create function private.stamp_time() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['customers', 'items', 'sales', 'payments', 'settings', 'history', 'stock_moves'] loop
    execute format('create trigger number_change before insert or update on public.%I for each row execute function private.number_change()', t);
    execute format('create index %I on public.%I (shop_id, seq)', t || '_seq', t);
  end loop;
  foreach t in array array['customers', 'items', 'sales', 'payments', 'settings'] loop
    execute format('create trigger stamp_time before insert or update on public.%I for each row execute function private.stamp_time()', t);
  end loop;
end $$;

create function private.move_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.items set qty = qty + new.change where shop_id = new.shop_id and id = new.item_id;
  return null;
end $$;
create trigger move_stock after insert on public.stock_moves for each row execute function private.move_stock();

-- ---------- who may do what ----------
-- Start from nothing: Supabase gives visitors broad rights on new tables, so take them all back first.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.in_shop(uuid) to authenticated;

grant select on public.shops, public.members, public.customers, public.items, public.sales, public.payments,
  public.settings, public.history, public.stock_moves to authenticated;
grant update (name) on public.shops to authenticated;
grant insert (shop_id, id, data, deleted), update (data, deleted)
  on public.customers, public.items, public.sales, public.payments, public.settings to authenticated;
grant insert (shop_id, id, data) on public.history, public.stock_moves to authenticated;

alter table public.shops enable row level security;
alter table public.members enable row level security;
create policy "members see their shop" on public.shops for select to authenticated using (private.in_shop(id));
create policy "members rename their shop" on public.shops for update to authenticated using (private.in_shop(id)) with check (private.in_shop(id));
create policy "people see their own memberships" on public.members for select to authenticated using (user_id = (select auth.uid()));

do $$ declare t text; begin
  foreach t in array array['customers', 'items', 'sales', 'payments', 'settings', 'history', 'stock_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own shop: read" on public.%I for select to authenticated using (private.in_shop(shop_id))', t);
    execute format('create policy "own shop: add" on public.%I for insert to authenticated with check (private.in_shop(shop_id))', t);
  end loop;
  foreach t in array array['customers', 'items', 'sales', 'payments', 'settings'] loop
    execute format('create policy "own shop: change" on public.%I for update to authenticated using (private.in_shop(shop_id)) with check (private.in_shop(shop_id))', t);
  end loop;
end $$;

-- ---------- what the app calls ----------
create function public.create_shop(name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); shop uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0)); -- two taps at once can't slip past the limit
  if (select count(*) from public.members m where m.user_id = me) >= 5 then raise exception 'You can have up to 5 shops'; end if;
  insert into public.shops (name) values (create_shop.name) returning id into shop;
  insert into public.members (shop_id, user_id) values (shop, me);
  return shop;
end $$;

-- Removes the shop and everything in it, for good. The app must ask twice before calling this.
create function public.delete_shop(shop uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_shop(shop) then raise exception 'Not your shop' using errcode = '42501'; end if;
  delete from public.shops where id = shop;
end $$;

-- Save a list of changes: all of them, or none. Sending the same list twice changes nothing.
-- Each change is {"store": "sales", "id": "...", "data": {...}} or {"store": "sales", "id": "...", "deleted": true}.
-- Runs with the caller's own rights, so the shop rules above still decide.
create function public.push(shop uuid, changes jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare t text; c jsonb;
begin
  if not private.in_shop(shop) then raise exception 'Not your shop' using errcode = '42501'; end if;
  if jsonb_typeof(changes) is distinct from 'array' then raise exception 'Changes must be a list'; end if;
  if jsonb_array_length(changes) > 500 then raise exception 'Send at most 500 changes at a time'; end if;
  if exists (select 1 from jsonb_array_elements(changes) x
    where x ->> 'store' is null or x ->> 'store' not in ('customers', 'items', 'sales', 'payments', 'settings', 'history', 'stock_moves'))
    then raise exception 'Unknown kind of record'; end if;
  -- customers before their sales, sales before their payments, items before their stock moves
  foreach t in array array['customers', 'items', 'sales', 'payments', 'stock_moves', 'settings', 'history'] loop
    for c in select x from jsonb_array_elements(changes) with ordinality as e (x, n) where x ->> 'store' = t order by n loop
      if t in ('history', 'stock_moves') then
        execute format('insert into public.%I (shop_id, id, data) values ($1, $2, $3) on conflict (shop_id, id) do nothing', t)
          using shop, c ->> 'id', c -> 'data';
      elsif (c ->> 'deleted')::boolean then
        execute format('update public.%I set data = ''{}'', deleted = true where shop_id = $1 and id = $2 and not deleted', t)
          using shop, c ->> 'id';
      else
        execute format('insert into public.%1$I as r (shop_id, id, data, deleted) values ($1, $2, $3, false)
          on conflict (shop_id, id) do update set data = excluded.data, deleted = false
          where r.deleted or r.data is distinct from excluded.data', t)
          using shop, c ->> 'id', c -> 'data';
      end if;
    end loop;
  end loop;
  return (select s.last_seq from public.shops s where s.id = shop);
end $$;

-- What changed in the shop after change number `since`, oldest first. Ask again from the last number until nothing comes back.
create function public.pull(shop uuid, since bigint default 0, most int default 500)
returns table (store text, id text, data jsonb, deleted boolean, qty numeric, seq bigint)
language sql stable security invoker set search_path = '' as $$
  select * from (
    select 'customers', r.id, r.data, r.deleted, null::numeric, r.seq from public.customers r where r.shop_id = shop and r.seq > since
    union all select 'items', r.id, r.data, r.deleted, r.qty, r.seq from public.items r where r.shop_id = shop and r.seq > since
    union all select 'sales', r.id, r.data, r.deleted, null, r.seq from public.sales r where r.shop_id = shop and r.seq > since
    union all select 'payments', r.id, r.data, r.deleted, null, r.seq from public.payments r where r.shop_id = shop and r.seq > since
    union all select 'settings', r.id, r.data, r.deleted, null, r.seq from public.settings r where r.shop_id = shop and r.seq > since
    union all select 'history', r.id, r.data, false, null, r.seq from public.history r where r.shop_id = shop and r.seq > since
  ) as news (store, id, data, deleted, qty, seq)
  order by seq limit least(greatest(most, 1), 1000);
$$;

revoke all on function public.create_shop(text), public.delete_shop(uuid), public.push(uuid, jsonb), public.pull(uuid, bigint, int) from public, anon;
grant execute on function public.create_shop(text), public.delete_shop(uuid), public.push(uuid, jsonb), public.pull(uuid, bigint, int) to authenticated;

-- ---------- product photos ----------
-- Kept as <shop id>/<item id>.jpg in a private bucket, under the same rule: your own shop only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 204800, array['image/jpeg']);
create policy "own shop photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select m.shop_id::text from public.members m where m.user_id = (select auth.uid())));
create policy "own shop photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] in (select m.shop_id::text from public.members m where m.user_id = (select auth.uid())));
create policy "own shop photos: change" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select m.shop_id::text from public.members m where m.user_id = (select auth.uid())))
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] in (select m.shop_id::text from public.members m where m.user_id = (select auth.uid())));
create policy "own shop photos: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select m.shop_id::text from public.members m where m.user_id = (select auth.uid())));
