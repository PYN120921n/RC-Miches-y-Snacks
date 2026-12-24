alter table public.orders add column seen_at timestamptz, add column courier_ping_at timestamptz;

create or replace function public.mark_order_seen(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  update public.orders set seen_at = now() where id = p_order and seen_at is null;
end $$;

create or replace function public.ping_customer(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'No autorizado'; end if;
  update public.orders set courier_ping_at = now()
   where id = p_order and fulfillment = 'delivery' and status = 'out_for_delivery'
     and (courier_ping_at is null or courier_ping_at < now() - interval '1 minute');
  if not found then raise exception 'No se pudo avisar: el pedido no está en camino o ya avisaste hace menos de un minuto.'; end if;
end $$;

grant execute on function public.mark_order_seen(uuid), public.ping_customer(uuid) to authenticated;
