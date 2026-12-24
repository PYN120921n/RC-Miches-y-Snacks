alter table public.push_subscriptions alter column order_id drop not null,
  add column user_id uuid references auth.users (id) on delete cascade;
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
