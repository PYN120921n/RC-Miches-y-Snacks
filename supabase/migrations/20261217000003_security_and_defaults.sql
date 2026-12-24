-- ============================================================================
-- RC Miches y Antojitos · Seguridad (RLS, permisos), almacenamiento y configuración inicial
-- Desarrollado por CR-Systems
-- ============================================================================

-- ───────── Row Level Security en TODAS las tablas ─────────
alter table public.profiles             enable row level security;
alter table public.categories           enable row level security;
alter table public.products             enable row level security;
alter table public.option_groups        enable row level security;
alter table public.options              enable row level security;
alter table public.product_option_groups enable row level security;
alter table public.rewards              enable row level security;
alter table public.delivery_zones       enable row level security;
alter table public.settings             enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_events         enable row level security;
alter table public.loyalty_ledger       enable row level security;
alter table public.audit_log            enable row level security;

-- Perfiles: cada persona ve y edita el suyo (solo columnas permitidas); el personal ve todos.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Catálogo: lectura pública de lo activo; escritura solo administración.
create policy categories_read on public.categories for select to anon, authenticated
  using (is_active or public.is_staff());
create policy categories_admin on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy products_read on public.products for select to anon, authenticated
  using (is_active or public.is_staff());
create policy products_admin on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy option_groups_read on public.option_groups for select to anon, authenticated using (true);
create policy option_groups_admin on public.option_groups for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy options_read on public.options for select to anon, authenticated using (true);
create policy options_admin on public.options for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy pog_read on public.product_option_groups for select to anon, authenticated using (true);
create policy pog_admin on public.product_option_groups for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy rewards_read on public.rewards for select to anon, authenticated
  using (is_active or public.is_staff());
create policy rewards_admin on public.rewards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy zones_read on public.delivery_zones for select to anon, authenticated
  using (is_active or public.is_staff());
create policy zones_admin on public.delivery_zones for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Configuración: lo público lo ve cualquiera; lo privado (datos bancarios) solo el personal.
create policy settings_read on public.settings for select to anon, authenticated
  using (is_public or public.is_staff());
create policy settings_admin on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Pedidos: cada cliente ve los suyos; el personal ve todos. Las escrituras SOLO ocurren
-- mediante funciones (create_order / set_order_status / set_payment_status).
create policy orders_select on public.orders for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_items.order_id and (o.user_id = auth.uid() or public.is_staff())));
create policy order_events_select on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_events.order_id and (o.user_id = auth.uid() or public.is_staff())));

create policy ledger_select on public.loyalty_ledger for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

create policy audit_select on public.audit_log for select to authenticated using (public.is_admin());

-- ───────── Permisos mínimos (principio de mínimo privilegio) ─────────
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories, public.products, public.option_groups, public.options,
                public.product_option_groups, public.rewards, public.delivery_zones, public.settings
  to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.option_groups, public.options,
                public.product_option_groups, public.rewards, public.delivery_zones, public.settings
  to authenticated;
grant select on public.profiles, public.orders, public.order_items, public.order_events,
                public.loyalty_ledger, public.audit_log
  to authenticated;
grant update (full_name, phone, default_address, marketing_opt_in) on public.profiles to authenticated;

grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant execute on function public.is_staff(), public.is_admin() to anon, authenticated, service_role;
grant execute on function public.set_order_status(uuid, public.order_status, text),
                          public.set_payment_status(uuid, public.payment_status, text),
                          public.adjust_points(uuid, integer, text),
                          public.set_user_role(uuid, public.user_role)
  to authenticated, service_role;
-- Solo el servidor (service_role) puede cotizar y crear pedidos: así los precios siempre los calcula la base de datos.
grant execute on function public.quote_order(jsonb), public.create_order(jsonb),
                          public.is_open_at(timestamptz), public.delivery_ok_at(timestamptz, public.delivery_zones),
                          public.app_setting(text)
  to service_role;

-- ───────── Almacenamiento (Supabase Storage) ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true,  3145728, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Imágenes de productos: lectura pública; solo administración sube o borra.
-- Comprobantes de pago: bucket privado SIN políticas (solo el servidor accede, con URLs firmadas de corta duración).
create policy "product_images_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');
create policy "product_images_admin" on storage.objects for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- ───────── Realtime: el panel recibe pedidos nuevos al instante ─────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders;
  end if;
exception when duplicate_object then
  null;
end $$;

-- ───────── Configuración inicial (editable desde Admin → Configuración) ─────────
insert into public.settings (key, value, is_public) values
  ('business', '{
    "name": "RC Miches y Antojitos",
    "tagline": "Compra fácil, rápido y seguro",
    "description": "Micheladas de tamarindo y frutos rojos, Sabritas preparadas, frutas con chamoy, charritos y gomitas. Preparados al momento en Yaxkukul, Yucatán.",
    "phone": "9911056899",
    "email": "",
    "address": "Calle 12 x 23 y 25 con Marta Falcón",
    "city": "Yaxkukul, Yucatán",
    "maps_url": "",
    "instagram": "",
    "facebook": "",
    "tiktok": ""
  }'::jsonb, true),
  ('hours', '{
    "timezone": "America/Merida",
    "weekly": {
      "0": {"open": true, "from": "12:00", "to": "20:00"},
      "1": {"open": true, "from": "12:00", "to": "20:00"},
      "2": {"open": true, "from": "12:00", "to": "20:00"},
      "3": {"open": true, "from": "12:00", "to": "20:00"},
      "4": {"open": true, "from": "12:00", "to": "20:00"},
      "5": {"open": true, "from": "12:00", "to": "20:00"},
      "6": {"open": true, "from": "12:00", "to": "20:00"}
    },
    "closed_dates": []
  }'::jsonb, true),
  ('ordering', '{
    "accepting": true,
    "pause_message": "Por ahora no estamos recibiendo pedidos. ¡Vuelve pronto!",
    "min_order": 0,
    "lead_minutes": 30,
    "slot_minutes": 30,
    "max_days_ahead": 7,
    "allow_asap": true,
    "guest_checkout": true,
    "max_open_orders_per_phone": 3,
    "transfer_requires_confirmation": true,
    "alcohol_delivery": true
  }'::jsonb, true),
  ('fulfillment', '{
    "pickup": {"enabled": true, "instructions": "Recoge tu pedido en la tienda. Te avisamos por WhatsApp cuando esté listo."},
    "delivery": {"enabled": true, "days": [6, 0], "from": "12:00", "to": "20:00",
                 "instructions": "Entregamos a domicilio los fines de semana en las zonas disponibles."}
  }'::jsonb, true),
  ('payments', '{
    "transfer": {"enabled": true, "pickup": true, "delivery": true,
                 "instructions": "Haz tu transferencia y sube tu comprobante. Preparamos tu pedido en cuanto confirmemos el pago."},
    "cash": {"enabled": true, "pickup": true, "delivery": true,
             "instructions": "Paga en efectivo al recibir o al recoger tu pedido. Si necesitas cambio, dinos con cuánto pagarás."},
    "card": {"enabled": false, "pickup": false, "delivery": false, "instructions": ""}
  }'::jsonb, true),
  ('bank_account', '{
    "bank": "",
    "beneficiary": "",
    "clabe": "",
    "account_number": "",
    "card_number": "",
    "reference_hint": "Usa el número de tu pedido como concepto de pago."
  }'::jsonb, false),
  ('loyalty', '{
    "enabled": true,
    "program_name": "Puntos RC",
    "pesos_per_point": 10,
    "welcome_points": 10,
    "max_rewards_per_order": 3
  }'::jsonb, true),
  ('appearance', '{
    "announcement_enabled": false,
    "announcement_text": "",
    "hero_title": "Micheladas, fruta con chamoy y todos tus antojitos",
    "hero_subtitle": "Pide en línea, recoge en tienda o recibe en tu casa. Paga con transferencia o en efectivo."
  }'::jsonb, true)
on conflict (key) do nothing;
