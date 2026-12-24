-- Límite de registros por conexión (el servidor crea las cuentas, así que Supabase no lo aplica).
create table if not exists public.signup_attempts (ip text not null, created_at timestamptz not null default now());
create index if not exists signup_attempts_idx on public.signup_attempts (ip, created_at);
alter table public.signup_attempts enable row level security; -- sin políticas: solo service_role

-- Restos del viejo aviso del repartidor.
drop function if exists public.ping_customer(uuid);
alter table public.orders drop column if exists courier_ping_at;
