create table public.push_subscriptions (
  endpoint   text primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_order_idx on public.push_subscriptions (order_id);
-- Sin políticas: solo el servidor (service role) puede leer o escribir.
alter table public.push_subscriptions enable row level security;
