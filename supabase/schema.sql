-- =====================================================================
-- LeiBoost v2 — database schema
-- Run once in Supabase → SQL Editor on a NEW project (safe to re-run).
-- Money is stored in whole pesos (int). Balances are never stored:
-- a customer's balance is the SUM of their wallet_entries.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Catalogue -------------------------------------------------

create table if not exists platforms (
  id          serial primary key,
  slug        text unique not null,
  name        text not null,
  sort_order  int  not null default 0,
  active      boolean not null default true
);

create table if not exists packages (
  id                  serial primary key,
  platform_id         int  not null references platforms(id) on delete cascade,
  slug                text unique not null,
  name                text not null,
  qty                 int  not null check (qty > 0),
  price_php           int  not null check (price_php > 0),
  delivery_note       text not null default 'Starts within 0–60 minutes',
  refill_days         int  not null default 0 check (refill_days >= 0),
  description         text,
  provider_service_id text,            -- upstream panel service ID
  sort_order          int  not null default 0,
  active              boolean not null default true,
  created_at          timestamptz not null default now()
);

-- ---------- Customers -------------------------------------------------

create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  is_blocked  boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Create a profile automatically whenever someone signs up.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), nullif(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Orders ----------------------------------------------------

create table if not exists orders (
  id                   uuid primary key default gen_random_uuid(),
  code                 text unique not null,
  user_id              uuid references profiles(id) on delete set null,  -- null = guest order
  package_id           int  not null references packages(id),
  package_name         text not null,
  qty                  int  not null,
  target_url           text not null,
  contact              text not null,          -- PRIVATE
  amount               int  not null,
  status               text not null default 'pending'
                       check (status in ('pending','paid','processing','completed','partial','failed','refunded','cancelled')),
  paid_with            text check (paid_with in ('paymongo','wallet','manual')),
  checkout_session_id  text,
  payment_method       text,
  paid_at              timestamptz,
  completed_at         timestamptz,
  refunded_amount      int  not null default 0 check (refunded_amount >= 0),
  provider_order_id    text,
  provider_status      text,
  start_count          int,
  remains              int,
  last_synced_at       timestamptz,
  admin_note           text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (refunded_amount <= amount)
);
create index if not exists orders_status_idx on orders(status, created_at desc);
create index if not exists orders_user_idx   on orders(user_id, created_at desc);

-- ---------- Top-ups & wallet -----------------------------------------

create table if not exists topups (
  id                   uuid primary key default gen_random_uuid(),
  code                 text unique not null,   -- TOP-XXXX-XXXX, PayMongo reference
  user_id              uuid not null references profiles(id) on delete cascade,
  amount               int  not null check (amount > 0),
  status               text not null default 'pending' check (status in ('pending','paid','cancelled')),
  checkout_session_id  text,
  payment_method       text,
  paid_at              timestamptz,
  admin_note           text,
  created_at           timestamptz not null default now()
);
create index if not exists topups_user_idx on topups(user_id, created_at desc);

create table if not exists wallet_entries (
  id          bigserial primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  amount      int  not null check (amount <> 0),       -- + credit, − debit
  kind        text not null check (kind in ('topup','order','refund','adjustment')),
  order_id    uuid references orders(id),
  topup_id    uuid references topups(id),
  note        text,
  created_by  text not null default 'system',
  created_at  timestamptz not null default now()
);
create index if not exists wallet_entries_user_idx on wallet_entries(user_id, created_at desc);
-- A top-up can be credited once, and an order can be charged once.
create unique index if not exists wallet_topup_once on wallet_entries(topup_id) where kind = 'topup';
create unique index if not exists wallet_order_once on wallet_entries(order_id) where kind = 'order';

create or replace view wallet_balances as
  select p.id as user_id, coalesce(sum(w.amount), 0)::int as balance
  from profiles p left join wallet_entries w on w.user_id = p.id
  group by p.id;

create table if not exists payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid references orders(id) on delete cascade,
  topup_id      uuid references topups(id) on delete cascade,
  provider      text not null,                -- 'paymongo' | 'manual'
  provider_ref  text,
  amount        int  not null,
  method        text,
  status        text not null default 'paid',
  paid_at       timestamptz not null default now(),
  raw           jsonb,
  check (order_id is not null or topup_id is not null)
);
create unique index if not exists payments_provider_ref_uq
  on payments(provider, provider_ref) where provider_ref is not null;

-- ---------- Support tickets ------------------------------------------

create table if not exists tickets (
  id          uuid primary key default gen_random_uuid(),
  number      serial unique,
  user_id     uuid not null references profiles(id) on delete cascade,
  order_id    uuid references orders(id) on delete set null,
  kind        text not null default 'support' check (kind in ('refill','support','payment','other')),
  subject     text not null,
  status      text not null default 'open' check (status in ('open','answered','closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tickets_status_idx on tickets(status, updated_at desc);
create index if not exists tickets_user_idx on tickets(user_id, updated_at desc);
-- One open refill request per order.
create unique index if not exists tickets_one_open_refill
  on tickets(order_id) where kind = 'refill' and status <> 'closed';

create table if not exists ticket_messages (
  id          bigserial primary key,
  ticket_id   uuid not null references tickets(id) on delete cascade,
  author      text not null check (author in ('customer','admin')),
  body        text not null check (length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);

-- ---------- Triggers --------------------------------------------------

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create or replace function orders_before_update() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists orders_touch on orders;
create trigger orders_touch before update on orders
  for each row execute function orders_before_update();

drop trigger if exists tickets_touch on tickets;
create trigger tickets_touch before update on tickets
  for each row execute function touch_updated_at();

-- ---------- Money functions (called only by the server) ---------------
-- Each one locks the customer's profile row first, so two requests for the
-- same customer run one after the other and can never overspend.

-- Pay for an order from the wallet. Raises INSUFFICIENT_FUNDS / BLOCKED / NO_PACKAGE.
create or replace function place_wallet_order(
  p_user uuid, p_package_id int, p_code text, p_target text
) returns table (order_id uuid, code text, amount int)
language plpgsql as $$
declare
  v_profile profiles%rowtype;
  v_pkg     packages%rowtype;
  v_balance int;
  v_order   uuid;
begin
  select * into v_profile from profiles where id = p_user for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_profile.is_blocked then raise exception 'BLOCKED'; end if;

  select * into v_pkg from packages where id = p_package_id and active;
  if not found then raise exception 'NO_PACKAGE'; end if;

  select coalesce(sum(w.amount), 0) into v_balance from wallet_entries w where w.user_id = p_user;
  if v_balance < v_pkg.price_php then raise exception 'INSUFFICIENT_FUNDS'; end if;

  insert into orders (code, user_id, package_id, package_name, qty, target_url, contact,
                      amount, status, paid_with, payment_method, paid_at)
  values (p_code, p_user, v_pkg.id, v_pkg.name, v_pkg.qty, p_target, v_profile.email,
          v_pkg.price_php, 'paid', 'wallet', 'wallet', now())
  returning id into v_order;

  insert into wallet_entries (user_id, amount, kind, order_id, note)
  values (p_user, -v_pkg.price_php, 'order', v_order, 'Order ' || p_code);

  return query select v_order, p_code, v_pkg.price_php;
end;
$$;

-- Credit a paid top-up exactly once. Returns 'credited' or 'not_pending'.
create or replace function credit_topup(
  p_topup_id uuid, p_method text, p_provider text, p_ref text
) returns text
language plpgsql as $$
declare v_t topups%rowtype;
begin
  select * into v_t from topups where id = p_topup_id for update;
  if not found or v_t.status <> 'pending' then return 'not_pending'; end if;

  perform 1 from profiles where id = v_t.user_id for update;

  update topups set status = 'paid', paid_at = now(), payment_method = p_method where id = p_topup_id;
  insert into wallet_entries (user_id, amount, kind, topup_id, note, created_by)
  values (v_t.user_id, v_t.amount, 'topup', p_topup_id, 'Top-up ' || v_t.code, p_provider);
  insert into payments (topup_id, provider, provider_ref, amount, method)
  values (p_topup_id, p_provider, p_ref, v_t.amount, p_method)
  on conflict do nothing;
  return 'credited';
end;
$$;

-- Refund part or all of a wallet customer's order back to their wallet.
-- Returns the order's new refunded total. Raises GUEST_ORDER / BAD_AMOUNT.
create or replace function refund_order_to_wallet(
  p_order_id uuid, p_amount int, p_note text, p_by text
) returns int
language plpgsql as $$
declare v_o orders%rowtype;
begin
  select * into v_o from orders where id = p_order_id for update;
  if not found then raise exception 'NO_ORDER'; end if;
  if v_o.user_id is null then raise exception 'GUEST_ORDER'; end if;
  if v_o.status = 'pending' then raise exception 'UNPAID'; end if;
  if p_amount <= 0 or v_o.refunded_amount + p_amount > v_o.amount then raise exception 'BAD_AMOUNT'; end if;

  perform 1 from profiles where id = v_o.user_id for update;

  update orders set refunded_amount = refunded_amount + p_amount where id = p_order_id;
  insert into wallet_entries (user_id, amount, kind, order_id, note, created_by)
  values (v_o.user_id, p_amount, 'refund', p_order_id, coalesce(p_note, 'Refund ' || v_o.code), p_by);
  return v_o.refunded_amount + p_amount;
end;
$$;

-- Admin credit/debit. A debit can't take the balance below zero.
create or replace function adjust_balance(
  p_user uuid, p_amount int, p_note text, p_by text
) returns int
language plpgsql as $$
declare v_balance int;
begin
  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if p_amount = 0 then raise exception 'BAD_AMOUNT'; end if;
  select coalesce(sum(amount), 0) into v_balance from wallet_entries where user_id = p_user;
  if v_balance + p_amount < 0 then raise exception 'INSUFFICIENT_FUNDS'; end if;
  insert into wallet_entries (user_id, amount, kind, note, created_by)
  values (p_user, p_amount, 'adjustment', p_note, p_by);
  return v_balance + p_amount;
end;
$$;

-- ---------- Lock everything down -------------------------------------
-- The site reads/writes only from the server with the service role key.
-- RLS on + no policies = the public anon key can read nothing.

alter table platforms       enable row level security;
alter table packages        enable row level security;
alter table profiles        enable row level security;
alter table orders          enable row level security;
alter table topups          enable row level security;
alter table wallet_entries  enable row level security;
alter table payments        enable row level security;
alter table tickets         enable row level security;
alter table ticket_messages enable row level security;

-- The view and functions must not be callable with the public key.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on wallet_balances from anon, authenticated;
    revoke execute on function place_wallet_order(uuid,int,text,text) from public, anon, authenticated;
    revoke execute on function credit_topup(uuid,text,text,text)       from public, anon, authenticated;
    revoke execute on function refund_order_to_wallet(uuid,int,text,text) from public, anon, authenticated;
    revoke execute on function adjust_balance(uuid,int,text,text)      from public, anon, authenticated;
    grant execute on function place_wallet_order(uuid,int,text,text)   to service_role;
    grant execute on function credit_topup(uuid,text,text,text)        to service_role;
    grant execute on function refund_order_to_wallet(uuid,int,text,text) to service_role;
    grant execute on function adjust_balance(uuid,int,text,text)       to service_role;
    grant select on wallet_balances to service_role;
  end if;
end $$;

-- ---------- Seed data (edit prices before launch) ----------------------

insert into platforms (slug, name, sort_order) values
  ('tiktok','TikTok',1), ('instagram','Instagram',2), ('facebook','Facebook',3),
  ('youtube','YouTube',4), ('telegram','Telegram',5)
on conflict (slug) do nothing;

insert into packages (platform_id, slug, name, qty, price_php, delivery_note, refill_days, sort_order) values
  ((select id from platforms where slug='tiktok'),    'tt-followers-500',   'TikTok Followers',      500,   149, 'Starts within 0–3 hours',   30, 1),
  ((select id from platforms where slug='tiktok'),    'tt-followers-1000',  'TikTok Followers',     1000,   269, 'Starts within 0–3 hours',   30, 2),
  ((select id from platforms where slug='tiktok'),    'tt-likes-1000',      'TikTok Likes',         1000,    99, 'Starts within 0–60 minutes',  0, 3),
  ((select id from platforms where slug='tiktok'),    'tt-views-10000',     'TikTok Views',        10000,    79, 'Starts instantly',            0, 4),
  ((select id from platforms where slug='instagram'), 'ig-followers-500',   'Instagram Followers',   500,   169, 'Starts within 0–3 hours',   30, 1),
  ((select id from platforms where slug='instagram'), 'ig-followers-1000',  'Instagram Followers',  1000,   299, 'Starts within 0–3 hours',   30, 2),
  ((select id from platforms where slug='instagram'), 'ig-likes-1000',      'Instagram Likes',      1000,    99, 'Starts within 0–60 minutes',  0, 3),
  ((select id from platforms where slug='facebook'),  'fb-page-likes-500',  'Facebook Page Likes',   500,   249, 'Starts within 0–6 hours',   30, 1),
  ((select id from platforms where slug='facebook'),  'fb-followers-1000',  'Facebook Followers',   1000,   299, 'Starts within 0–6 hours',   30, 2),
  ((select id from platforms where slug='facebook'),  'fb-post-likes-500',  'Facebook Post Likes',   500,   119, 'Starts within 0–60 minutes',  0, 3),
  ((select id from platforms where slug='youtube'),   'yt-subs-500',        'YouTube Subscribers',   500,   699, 'Starts within 0–24 hours',  30, 1),
  ((select id from platforms where slug='youtube'),   'yt-views-5000',      'YouTube Views',        5000,   399, 'Starts within 0–6 hours',    0, 2),
  ((select id from platforms where slug='telegram'),  'tg-members-1000',    'Telegram Members',     1000,   249, 'Starts within 0–3 hours',   15, 1),
  ((select id from platforms where slug='telegram'),  'tg-post-views-5000', 'Telegram Post Views',  5000,    69, 'Starts instantly',            0, 2)
on conflict (slug) do nothing;
