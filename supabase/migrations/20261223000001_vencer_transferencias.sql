-- Cancela transferencias sin comprobante tras X minutos (ordering.transfer_expire_minutes; 0 = nunca).
-- El trigger de pedidos devuelve existencias y puntos.
create or replace function public.expire_transfer_orders() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_min integer := coalesce((public.app_setting('ordering')->>'transfer_expire_minutes')::integer, 0);
begin
  if v_min <= 0 then return; end if;
  with expired as (
    update public.orders o set status = 'cancelled', cancel_reason = 'No recibimos el pago a tiempo.'
     where o.payment_method = 'transfer' and o.payment_status = 'pending' and o.status = 'pending'
       and o.scheduled_for is null and o.created_at < now() - make_interval(mins => v_min)
       and not exists (select 1 from public.order_events e where e.order_id = o.id and e.note like 'Comprobante rechazado%')
    returning o.id
  )
  insert into public.order_events (order_id, status, note)
  select id, 'cancelled', 'Cancelado automáticamente por falta de pago' from expired;
end $$;

revoke all on function public.expire_transfer_orders() from public, anon, authenticated;
grant execute on function public.expire_transfer_orders() to service_role;
