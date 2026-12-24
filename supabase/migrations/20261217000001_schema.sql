-- ============================================================================
-- RC Miches y Antojitos · Esquema base
-- Desarrollado por CR-Systems
-- ----------------------------------------------------------------------------
-- Orden de ejecución: 0001 (este) → 0002 funciones → 0003 seguridad y config.
-- Todas las cantidades de dinero están en MXN (ISO 4217) y las fechas en
-- timestamptz (ISO 8601 / UTC).
-- ============================================================================

-- ───────── Tipos ─────────
create type public.user_role        as enum ('customer', 'staff', 'admin');
create type public.fulfillment_type as enum ('pickup', 'delivery');
create type public.payment_method   as enum ('transfer', 'cash', 'card');
create type public.payment_status   as enum ('pending', 'proof_uploaded', 'paid', 'refunded');
create type public.order_status     as enum ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled');
create type public.order_channel    as enum ('web', 'pos');
create type public.ledger_reason    as enum ('earn', 'redeem', 'welcome', 'adjust', 'refund');

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────── Perfiles (1 a 1 con auth.users) ─────────
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null default '',
  phone            text,
  role             public.user_role not null default 'customer',
  points_balance   integer not null default 0 check (points_balance >= 0),
  default_address  jsonb,
  marketing_opt_in boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index profiles_phone_idx on public.profiles (phone);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ───────── Catálogo ─────────
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text,
  emoji       text,
  color       text not null default '#FAD0DD',
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid references public.categories (id) on delete set null,
  slug             text not null unique,
  name             text not null,
  description      text,
  price            numeric(10,2) not null check (price >= 0),
  image_path       text,
  badge            text,
  is_active        boolean not null default true,
  is_featured      boolean not null default false,
  contains_alcohol boolean not null default false,
  track_stock      boolean not null default false,
  stock_quantity   integer not null default 0 check (stock_quantity >= 0),
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- Grupos de opciones reutilizables (Tamaño, Escarchado, Extras…)
create table public.option_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  min_select  integer not null default 0 check (min_select >= 0),
  max_select  integer not null default 1 check (max_select >= 1),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  check (max_select >= min_select)
);

create table public.options (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.option_groups (id) on delete cascade,
  name        text not null,
  price_delta numeric(10,2) not null default 0,
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  sort_order  integer not null default 0
);
create index options_group_idx on public.options (group_id);

create table public.product_option_groups (
  product_id uuid not null references public.products (id) on delete cascade,
  group_id   uuid not null references public.option_groups (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (product_id, group_id)
);

-- Programa de lealtad: productos que se pueden canjear con puntos
create table public.rewards (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null unique references public.products (id) on delete cascade,
  points_cost integer not null check (points_cost > 0),
  is_active   boolean not null default true,
  sort_order  integer not null default 0
);

-- Zonas de envío
create table public.delivery_zones (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  fee         numeric(10,2) not null default 0 check (fee >= 0),
  min_order   numeric(10,2) not null default 0 check (min_order >= 0),
  eta_minutes integer not null default 45,
  days        smallint[] not null default '{}',   -- vacío = usa los días globales de envío
  is_active   boolean not null default true,
  sort_order  integer not null default 0
);

-- Configuración del negocio (clave → JSON). is_public=false solo la ve el personal.
create table public.settings (
  key        text primary key,
  value      jsonb not null,
  is_public  boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ───────── Pedidos ─────────
create sequence public.order_number_seq start 1;

create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  number             bigint not null unique,
  code               text not null unique,
  user_id            uuid references auth.users (id) on delete set null,
  channel            public.order_channel not null default 'web',
  fulfillment        public.fulfillment_type not null,
  status             public.order_status not null default 'pending',
  payment_method     public.payment_method not null,
  payment_status     public.payment_status not null default 'pending',
  customer_name      text not null,
  customer_phone     text not null,
  customer_email     text,
  zone_id            uuid references public.delivery_zones (id) on delete set null,
  zone_name          text,
  address            jsonb,
  scheduled_for      timestamptz,
  notes              text,
  subtotal           numeric(10,2) not null,
  delivery_fee       numeric(10,2) not null default 0,
  discount           numeric(10,2) not null default 0,
  total              numeric(10,2) not null,
  cash_tendered      numeric(10,2),
  points_earned      integer not null default 0,
  points_redeemed    integer not null default 0,
  tracking_token     uuid not null default gen_random_uuid(),
  payment_proof_path text,
  paid_at            timestamptz,
  confirmed_by       uuid references auth.users (id) on delete set null,
  created_by         uuid references auth.users (id) on delete set null,
  cancel_reason      text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  completed_at       timestamptz
);
create index orders_user_idx    on public.orders (user_id, created_at desc);
create index orders_status_idx  on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_phone_idx   on public.orders (customer_phone);
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

create table public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  product_id  uuid references public.products (id) on delete set null,
  name        text not null,
  quantity    integer not null check (quantity > 0),
  unit_price  numeric(10,2) not null,
  line_total  numeric(10,2) not null,
  options     jsonb not null default '[]'::jsonb,
  notes       text,
  is_reward   boolean not null default false,
  points_cost integer not null default 0
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     public.order_status,
  note       text,
  actor_id   uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

-- ───────── Puntos de lealtad (libro mayor) ─────────
create table public.loyalty_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  delta      integer not null check (delta <> 0),
  reason     public.ledger_reason not null,
  order_id   uuid references public.orders (id) on delete set null,
  note       text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ledger_user_idx on public.loyalty_ledger (user_id, created_at desc);

-- ───────── Bitácora de auditoría (ISO/IEC 27001 · registro de eventos) ─────────
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,
  table_name text not null,
  record_id  text,
  old_data   jsonb,
  new_data   jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
