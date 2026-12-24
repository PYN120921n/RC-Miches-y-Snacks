-- ============================================================================
-- RC Miches y Antojitos · Funciones, triggers y reglas de negocio
-- Desarrollado por CR-Systems
-- ============================================================================

-- ───────── Ayudantes de seguridad ─────────
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('staff', 'admin') from public.profiles p where p.id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'admin' from public.profiles p where p.id = auth.uid()), false)
$$;

create or replace function public.app_setting(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.value from public.settings s where s.key = p_key
$$;

-- ───────── Alta de usuario → perfil + bono de bienvenida ─────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_loy jsonb := coalesce(public.app_setting('loyalty'), '{}'::jsonb);
  v_welcome integer := coalesce((v_loy->>'welcome_points')::integer, 0);
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80),
    nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'phone', ''), '\D', '', 'g'), '')
  )
  on conflict (id) do nothing;

  if v_welcome > 0 and coalesce((v_loy->>'enabled')::boolean, true) then
    insert into public.loyalty_ledger (user_id, delta, reason, note)
    values (new.id, v_welcome, 'welcome', 'Bono de bienvenida');
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────── Libro mayor de puntos → saldo del perfil ─────────
create or replace function public.ledger_apply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set points_balance = points_balance + new.delta where id = new.user_id;
  if not found then
    raise exception 'Cliente no encontrado.';
  end if;
  return null;
exception when check_violation then
  raise exception 'Puntos insuficientes.';
end $$;

create trigger loyalty_ledger_apply after insert on public.loyalty_ledger
  for each row execute function public.ledger_apply();

-- ───────── Efectos de cambio de estado del pedido (puntos y existencias) ─────────
create or replace function public.orders_side_effects() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prev public.order_status;
begin
  if tg_op = 'UPDATE' then
    v_prev := old.status;
  end if;

  if new.status = 'completed' and v_prev is distinct from 'completed' then
    -- Los puntos ganados se abonan cuando el pedido se completa
    if new.user_id is not null and new.points_earned > 0
       and not exists (select 1 from public.loyalty_ledger l where l.order_id = new.id and l.reason = 'earn') then
      insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
      values (new.user_id, new.points_earned, 'earn', new.id, 'Puntos por el pedido ' || new.code);
    end if;
  elsif new.status = 'cancelled' and v_prev is distinct from 'cancelled' then
    -- Se devuelven los puntos canjeados y las existencias
    if new.user_id is not null and new.points_redeemed > 0
       and not exists (select 1 from public.loyalty_ledger l where l.order_id = new.id and l.reason = 'refund') then
      insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
      values (new.user_id, new.points_redeemed, 'refund', new.id, 'Puntos devueltos del pedido ' || new.code);
    end if;
    update public.products p
       set stock_quantity = p.stock_quantity + s.q
      from (select oi.product_id, sum(oi.quantity)::integer as q
              from public.order_items oi
             where oi.order_id = new.id and oi.product_id is not null
             group by oi.product_id) s
     where p.id = s.product_id and p.track_stock;
  end if;
  return null;
end $$;

create trigger orders_after_change after insert or update of status on public.orders
  for each row execute function public.orders_side_effects();

-- ───────── Auditoría genérica ─────────
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb;
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into public.audit_log (actor_id, action, table_name, record_id, old_data, new_data)
  values (
    auth.uid(), tg_op, tg_table_name, coalesce(v_row->>'id', v_row->>'key'),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

create or replace function public.audit_role_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), 'ROLE_CHANGE', 'profiles', new.id::text,
          jsonb_build_object('role', old.role), jsonb_build_object('role', new.role));
  return null;
end $$;

create trigger audit_settings  after insert or update or delete on public.settings       for each row execute function public.audit_row();
create trigger audit_products  after insert or update or delete on public.products       for each row execute function public.audit_row();
create trigger audit_zones     after insert or update or delete on public.delivery_zones for each row execute function public.audit_row();
create trigger audit_rewards   after insert or update or delete on public.rewards        for each row execute function public.audit_row();
create trigger audit_categories after insert or update or delete on public.categories    for each row execute function public.audit_row();
create trigger audit_roles after update of role on public.profiles
  for each row when (old.role is distinct from new.role) execute function public.audit_role_change();

-- ───────── Horarios (misma lógica que src/lib/schedule.ts) ─────────
create or replace function public.is_open_at(p_ts timestamptz) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hours jsonb := coalesce(public.app_setting('hours'), '{}'::jsonb);
  v_local timestamp := p_ts at time zone coalesce(v_hours->>'timezone', 'America/Merida');
  v_day   jsonb := v_hours->'weekly'->(extract(dow from v_local)::integer)::text;
begin
  if v_day is null or not coalesce((v_day->>'open')::boolean, false) then
    return false;
  end if;
  if coalesce(v_hours->'closed_dates', '[]'::jsonb) @> to_jsonb((v_local::date)::text) then
    return false;
  end if;
  return coalesce(v_local::time >= (v_day->>'from')::time and v_local::time < (v_day->>'to')::time, false);
end $$;

create or replace function public.delivery_ok_at(p_ts timestamptz, p_zone public.delivery_zones) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_cfg   jsonb := coalesce(public.app_setting('fulfillment')->'delivery', '{}'::jsonb);
  v_tz    text := coalesce(public.app_setting('hours')->>'timezone', 'America/Merida');
  v_local timestamp := p_ts at time zone v_tz;
  v_dow   integer := extract(dow from v_local)::integer;
  v_days  integer[];
  v_from  time := coalesce((v_cfg->>'from')::time, '00:00');
  v_to    time := coalesce((v_cfg->>'to')::time, '23:59');
begin
  if not coalesce((v_cfg->>'enabled')::boolean, true) then
    return false;
  end if;
  if p_zone.days is not null and cardinality(p_zone.days) > 0 then
    v_days := p_zone.days::integer[];
  else
    select coalesce(array_agg(x::integer), '{}') into v_days
      from jsonb_array_elements_text(coalesce(v_cfg->'days', '[]'::jsonb)) as x;
  end if;
  if cardinality(v_days) = 0 or not (v_dow = any (v_days)) then
    return false;
  end if;
  return v_local::time >= v_from and v_local::time < v_to;
end $$;

-- ───────── Cotización: el servidor es la única fuente de verdad de los precios ─────────
-- Entrada (jsonb): { user_id, channel, fulfillment, zone_id, payment_method, discount, age_confirmed,
--                    items: [{ product_id, quantity, option_ids: [], notes, redeem }] }
create or replace function public.quote_order(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_channel     public.order_channel    := coalesce(nullif(p->>'channel', ''), 'web')::public.order_channel;
  v_fulfillment public.fulfillment_type := coalesce(nullif(p->>'fulfillment', ''), 'pickup')::public.fulfillment_type;
  v_payment     public.payment_method   := coalesce(nullif(p->>'payment_method', ''), 'cash')::public.payment_method;
  v_user        uuid := nullif(p->>'user_id', '')::uuid;
  v_zone_id     uuid := nullif(p->>'zone_id', '')::uuid;
  v_zone        public.delivery_zones;
  v_prod        public.products;
  v_reward      public.rewards;
  v_ful         jsonb := coalesce(public.app_setting('fulfillment'), '{}'::jsonb);
  v_pay         jsonb := coalesce(public.app_setting('payments'), '{}'::jsonb);
  v_ord         jsonb := coalesce(public.app_setting('ordering'), '{}'::jsonb);
  v_loy         jsonb := coalesce(public.app_setting('loyalty'), '{}'::jsonb);
  v_loyalty_on  boolean := coalesce((v_loy->>'enabled')::boolean, true);
  v_ppp         numeric := greatest(coalesce((v_loy->>'pesos_per_point')::numeric, 10), 0.01);
  v_max_rewards integer := coalesce((v_loy->>'max_rewards_per_order')::integer, 3);
  v_min_order   numeric := coalesce((v_ord->>'min_order')::numeric, 0);
  v_issues      text[] := '{}';
  v_lines       jsonb := '[]'::jsonb;
  v_item        jsonb;
  v_grp         record;
  v_sel         uuid[];
  v_qty         integer;
  v_redeem      boolean;
  v_is_reward   boolean;
  v_cnt         integer;
  v_valid       integer;
  v_opt_sum     numeric(10,2);
  v_opt_snap    jsonb;
  v_unit        numeric(10,2);
  v_line_total  numeric(10,2);
  v_subtotal    numeric(10,2) := 0;
  v_eligible    numeric(10,2) := 0;
  v_points_cost integer := 0;
  v_reward_qty  integer := 0;
  v_fee         numeric(10,2) := 0;
  v_discount    numeric(10,2) := 0;
  v_total       numeric(10,2);
  v_balance     integer := 0;
  v_has_alcohol boolean := false;
  v_n_items     integer := 0;
begin
  -- Disponibilidad de envío / recoger / método de pago (solo pedidos web)
  if v_channel = 'web' then
    if v_fulfillment = 'delivery' and not coalesce((v_ful->'delivery'->>'enabled')::boolean, true) then
      v_issues := array_append(v_issues, 'El envío a domicilio no está disponible por ahora.');
    elsif v_fulfillment = 'pickup' and not coalesce((v_ful->'pickup'->>'enabled')::boolean, true) then
      v_issues := array_append(v_issues, 'Recoger en tienda no está disponible por ahora.');
    end if;
    if v_payment = 'card'
       or not coalesce((v_pay->(v_payment::text)->>'enabled')::boolean, false)
       or not coalesce((v_pay->(v_payment::text)->>(v_fulfillment::text))::boolean, true) then
      v_issues := array_append(v_issues, 'Ese método de pago no está disponible para tu pedido.');
    end if;
  end if;

  if v_fulfillment = 'delivery' then
    select * into v_zone from public.delivery_zones z where z.id = v_zone_id and z.is_active;
    if not found then
      v_issues := array_append(v_issues, 'Elige una zona de entrega válida.');
    else
      v_fee := v_zone.fee;
    end if;
  end if;

  -- Productos
  for v_item in select e.value from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) as e loop
    v_n_items := v_n_items + 1;
    v_qty := greatest(coalesce((v_item->>'quantity')::integer, 1), 1);
    v_redeem := coalesce((v_item->>'redeem')::boolean, false);
    v_is_reward := false;

    select * into v_prod from public.products x where x.id = (v_item->>'product_id')::uuid;
    if not found or not v_prod.is_active then
      v_issues := array_append(v_issues, 'Un producto de tu pedido ya no está disponible.');
      continue;
    end if;
    if v_prod.track_stock and v_prod.stock_quantity < v_qty then
      v_issues := array_append(v_issues, format('No hay suficientes existencias de "%s".', v_prod.name));
    end if;

    v_sel := array(
      select distinct o.val::uuid
        from jsonb_array_elements_text(coalesce(v_item->'option_ids', '[]'::jsonb)) as o(val)
    );

    -- Reglas de cada grupo de opciones del producto
    for v_grp in
      select og.id, og.name, og.min_select, og.max_select
        from public.product_option_groups pog
        join public.option_groups og on og.id = pog.group_id
       where pog.product_id = v_prod.id
       order by pog.sort_order
    loop
      select count(*) into v_cnt
        from public.options o
       where o.group_id = v_grp.id and o.is_active and o.id = any (v_sel);
      if v_cnt < v_grp.min_select then
        v_issues := array_append(v_issues, format('Elige al menos %s opción(es) en "%s" de %s.', v_grp.min_select, v_grp.name, v_prod.name));
      elsif v_cnt > v_grp.max_select then
        v_issues := array_append(v_issues, format('Elige máximo %s opción(es) en "%s" de %s.', v_grp.max_select, v_grp.name, v_prod.name));
      end if;
    end loop;

    select count(*),
           coalesce(sum(o.price_delta), 0),
           coalesce(jsonb_agg(jsonb_build_object('group', og.name, 'name', o.name, 'price_delta', o.price_delta)
                              order by og.sort_order, o.sort_order), '[]'::jsonb)
      into v_valid, v_opt_sum, v_opt_snap
      from public.options o
      join public.product_option_groups pog on pog.group_id = o.group_id and pog.product_id = v_prod.id
      join public.option_groups og on og.id = o.group_id
     where o.is_active and o.id = any (v_sel);
    if v_valid <> coalesce(cardinality(v_sel), 0) then
      v_issues := array_append(v_issues, format('Una opción elegida para "%s" ya no está disponible.', v_prod.name));
    end if;

    v_unit := v_prod.price + v_opt_sum;
    if v_redeem then
      select * into v_reward from public.rewards r where r.product_id = v_prod.id and r.is_active;
      if not found or not v_loyalty_on or v_user is null then
        v_issues := array_append(v_issues, format('"%s" no se puede canjear con puntos.', v_prod.name));
      else
        v_is_reward := true;
        v_unit := v_opt_sum;                       -- el producto es gratis; los extras sí se cobran
        v_points_cost := v_points_cost + v_reward.points_cost * v_qty;
        v_reward_qty := v_reward_qty + v_qty;
      end if;
    end if;

    v_line_total := v_unit * v_qty;
    v_subtotal := v_subtotal + v_line_total;
    if not v_is_reward then
      v_eligible := v_eligible + v_line_total;
    end if;
    if v_prod.contains_alcohol then
      v_has_alcohol := true;
    end if;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_prod.id,
      'name', v_prod.name,
      'quantity', v_qty,
      'unit_price', v_unit,
      'line_total', v_line_total,
      'options', v_opt_snap,
      'notes', left(coalesce(v_item->>'notes', ''), 200),
      'is_reward', v_is_reward,
      'points_cost', case when v_is_reward then v_reward.points_cost * v_qty else 0 end,
      'contains_alcohol', v_prod.contains_alcohol
    ));
  end loop;

  if v_n_items = 0 then
    v_issues := array_append(v_issues, 'Tu carrito está vacío.');
  end if;

  -- Puntos: saldo y límite de canjes por pedido
  if v_points_cost > 0 then
    select pr.points_balance into v_balance from public.profiles pr where pr.id = v_user;
    if coalesce(v_balance, 0) < v_points_cost then
      v_issues := array_append(v_issues, format('Necesitas %s puntos para este canje y tienes %s.', v_points_cost, coalesce(v_balance, 0)));
    end if;
    if v_reward_qty > v_max_rewards then
      v_issues := array_append(v_issues, format('Puedes canjear máximo %s productos por pedido.', v_max_rewards));
    end if;
  end if;

  -- Descuento (solo mostrador)
  if v_channel = 'pos' then
    v_discount := least(greatest(coalesce(nullif(p->>'discount', '')::numeric, 0), 0), v_subtotal);
  end if;

  -- Pedido mínimo
  if v_channel = 'web' and (v_subtotal - v_discount) < v_min_order then
    v_issues := array_append(v_issues, format('El pedido mínimo es de $%s.', trim(to_char(v_min_order, 'FM999990.00'))));
  end if;
  if v_fulfillment = 'delivery' and v_zone.id is not null and (v_subtotal - v_discount) < v_zone.min_order then
    v_issues := array_append(v_issues, format('Para enviar a %s el pedido mínimo es de $%s.', v_zone.name, trim(to_char(v_zone.min_order, 'FM999990.00'))));
  end if;

  -- Bebidas con alcohol: solo mayores de 18 años
  if v_channel = 'web' and v_has_alcohol then
    if not coalesce((p->>'age_confirmed')::boolean, false) then
      v_issues := array_append(v_issues, 'Confirma que eres mayor de 18 años para pedir bebidas con alcohol.');
    end if;
    if v_fulfillment = 'delivery' and not coalesce((v_ord->>'alcohol_delivery')::boolean, true) then
      v_issues := array_append(v_issues, 'Las bebidas con alcohol solo se entregan en tienda.');
    end if;
  end if;

  v_total := v_subtotal + v_fee - v_discount;

  return jsonb_build_object(
    'lines', v_lines,
    'subtotal', v_subtotal,
    'delivery_fee', v_fee,
    'discount', v_discount,
    'total', v_total,
    'potential_points', floor(greatest(v_eligible - v_discount, 0) / v_ppp)::integer,
    'points_earned', case when v_user is not null and v_loyalty_on then floor(greatest(v_eligible - v_discount, 0) / v_ppp)::integer else 0 end,
    'points_redeemed', v_points_cost,
    'has_alcohol', v_has_alcohol,
    'zone_name', v_zone.name,
    'issues', to_jsonb(v_issues)
  );
end $$;

-- ───────── Crear pedido (atómico) ─────────
create or replace function public.create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_pr          jsonb;
  v_channel     public.order_channel    := coalesce(nullif(p->>'channel', ''), 'web')::public.order_channel;
  v_fulfillment public.fulfillment_type := coalesce(nullif(p->>'fulfillment', ''), 'pickup')::public.fulfillment_type;
  v_payment     public.payment_method   := coalesce(nullif(p->>'payment_method', ''), 'cash')::public.payment_method;
  v_user        uuid := nullif(p->>'user_id', '')::uuid;
  v_zone_id     uuid := nullif(p->>'zone_id', '')::uuid;
  v_sched       timestamptz := nullif(p->>'scheduled_for', '')::timestamptz;
  v_creator     uuid := nullif(p->>'created_by', '')::uuid;
  v_ord         jsonb := coalesce(public.app_setting('ordering'), '{}'::jsonb);
  v_zone        public.delivery_zones;
  v_name        text := left(btrim(coalesce(p->>'customer_name', '')), 80);
  v_phone       text := regexp_replace(coalesce(p->>'customer_phone', ''), '\D', '', 'g');
  v_email       text := nullif(left(btrim(coalesce(p->>'customer_email', '')), 120), '');
  v_notes       text := nullif(left(btrim(coalesce(p->>'notes', '')), 300), '');
  v_cash        numeric(10,2) := nullif(p->>'cash_tendered', '')::numeric;
  v_target      timestamptz;
  v_number      bigint;
  v_code        text;
  v_id          uuid;
  v_token       uuid;
  v_total       numeric(10,2);
  v_status      public.order_status := 'pending';
  v_pstatus     public.payment_status := 'pending';
  v_open_orders integer;
  v_max_open    integer := coalesce((v_ord->>'max_open_orders_per_phone')::integer, 3);
  v_lead        integer := coalesce((v_ord->>'lead_minutes')::integer, 30);
  v_days        integer := coalesce((v_ord->>'max_days_ahead')::integer, 7);
  v_points_out  integer;
  r             record;
begin
  if v_channel = 'web' then
    if v_name = '' then raise exception 'Escribe tu nombre.'; end if;
    if length(v_phone) <> 10 then raise exception 'Escribe un teléfono de 10 dígitos.'; end if;
  else
    v_name := coalesce(nullif(v_name, ''), 'Cliente de mostrador');
    v_phone := coalesce(nullif(v_phone, ''), '0000000000');
  end if;

  if v_fulfillment = 'delivery' and coalesce(btrim(p->'address'->>'street'), '') = '' then
    raise exception 'Escribe la dirección de entrega.';
  end if;

  v_pr := public.quote_order(p);
  if jsonb_array_length(v_pr->'issues') > 0 then
    raise exception '%', v_pr->'issues'->>0;
  end if;
  v_total := (v_pr->>'total')::numeric;

  if v_channel = 'web' then
    if not coalesce((v_ord->>'accepting')::boolean, true) then
      raise exception '%', coalesce(nullif(v_ord->>'pause_message', ''), 'Por ahora no estamos recibiendo pedidos.');
    end if;
    v_target := coalesce(v_sched, now());
    if v_sched is null then
      if not coalesce((v_ord->>'allow_asap')::boolean, true) then
        raise exception 'Elige el día y la hora de tu pedido.';
      end if;
    else
      if v_sched < now() + make_interval(mins => greatest(v_lead - 5, 0)) then
        raise exception 'Elige un horario con un poco más de anticipación.';
      end if;
      if v_sched > now() + make_interval(days => v_days) then
        raise exception 'Ese horario queda demasiado lejos.';
      end if;
    end if;
    if not public.is_open_at(v_target) then
      raise exception 'Estamos cerrados en ese horario.';
    end if;
    if v_fulfillment = 'delivery' then
      select * into v_zone from public.delivery_zones z where z.id = v_zone_id;
      if not public.delivery_ok_at(v_target, v_zone) then
        raise exception 'No hacemos envíos en ese día u horario.';
      end if;
    end if;
    select count(*) into v_open_orders
      from public.orders o
     where o.customer_phone = v_phone
       and o.status in ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')
       and o.created_at > now() - interval '24 hours';
    if v_open_orders >= v_max_open then
      raise exception 'Ya tienes varios pedidos en proceso. Espera a que se completen para hacer otro.';
    end if;
  else
    v_status := 'completed';
    v_pstatus := 'paid';
  end if;

  if v_payment = 'cash' and v_cash is not null and v_cash < v_total then
    raise exception 'El monto con el que pagas debe cubrir el total.';
  end if;

  v_number := nextval('public.order_number_seq');
  v_code := 'RC-' || case when v_number < 10000 then lpad(v_number::text, 4, '0') else v_number::text end;

  insert into public.orders (
    number, code, user_id, channel, fulfillment, status, payment_method, payment_status,
    customer_name, customer_phone, customer_email, zone_id, zone_name, address, scheduled_for, notes,
    subtotal, delivery_fee, discount, total, cash_tendered, points_earned, points_redeemed,
    created_by, paid_at, completed_at
  ) values (
    v_number, v_code, v_user, v_channel, v_fulfillment, v_status, v_payment, v_pstatus,
    v_name, v_phone, v_email, case when v_fulfillment = 'delivery' then v_zone_id end,
    case when v_fulfillment = 'delivery' then v_pr->>'zone_name' end,
    case when v_fulfillment = 'delivery' then p->'address' end,
    v_sched, v_notes,
    (v_pr->>'subtotal')::numeric, (v_pr->>'delivery_fee')::numeric, (v_pr->>'discount')::numeric, v_total,
    case when v_payment = 'cash' then v_cash end,
    (v_pr->>'points_earned')::integer, (v_pr->>'points_redeemed')::integer,
    v_creator,
    case when v_channel = 'pos' then now() end,
    case when v_channel = 'pos' then now() end
  ) returning id, tracking_token into v_id, v_token;

  insert into public.order_items (order_id, product_id, name, quantity, unit_price, line_total, options, notes, is_reward, points_cost)
  select v_id, (l->>'product_id')::uuid, l->>'name', (l->>'quantity')::integer,
         (l->>'unit_price')::numeric, (l->>'line_total')::numeric, coalesce(l->'options', '[]'::jsonb),
         nullif(l->>'notes', ''), (l->>'is_reward')::boolean, (l->>'points_cost')::integer
    from jsonb_array_elements(v_pr->'lines') as l;

  -- Existencias (con bloqueo de fila para evitar sobreventa)
  for r in select oi.product_id, sum(oi.quantity)::integer as q
             from public.order_items oi where oi.order_id = v_id group by oi.product_id loop
    perform 1 from public.products x where x.id = r.product_id and x.track_stock for update;
    if found then
      update public.products x set stock_quantity = x.stock_quantity - r.q
       where x.id = r.product_id and x.stock_quantity >= r.q;
      if not found then
        raise exception 'Ya no hay existencias suficientes de uno de tus productos.';
      end if;
    end if;
  end loop;

  -- Canje de puntos (se reservan al crear el pedido; se devuelven si se cancela)
  v_points_out := (v_pr->>'points_redeemed')::integer;
  if v_points_out > 0 then
    insert into public.loyalty_ledger (user_id, delta, reason, order_id, note, created_by)
    values (v_user, -v_points_out, 'redeem', v_id, 'Canje en el pedido ' || v_code, v_user);
  end if;

  insert into public.order_events (order_id, status, note, actor_id)
  values (v_id, v_status, case when v_channel = 'pos' then 'Venta en mostrador' else 'Pedido recibido' end, v_creator);

  return jsonb_build_object('id', v_id, 'code', v_code, 'token', v_token, 'total', v_total, 'status', v_status);
end $$;

-- ───────── Cambios de estado (solo personal) ─────────
create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o     public.orders;
  v_ok  boolean;
  v_ord jsonb := coalesce(public.app_setting('ordering'), '{}'::jsonb);
begin
  if not public.is_staff() then
    raise exception 'No tienes permiso para hacer esto.' using errcode = '42501';
  end if;
  select * into o from public.orders x where x.id = p_order for update;
  if not found then
    raise exception 'Pedido no encontrado.';
  end if;
  if o.status = p_status then
    return;
  end if;

  v_ok := case o.status
    when 'pending'          then p_status in ('confirmed', 'preparing', 'cancelled')
    when 'confirmed'        then p_status in ('preparing', 'cancelled')
    when 'preparing'        then p_status in ('ready', 'cancelled')
    when 'ready'            then (o.fulfillment = 'delivery' and p_status in ('out_for_delivery', 'cancelled'))
                              or (o.fulfillment = 'pickup' and p_status in ('completed', 'cancelled'))
    when 'out_for_delivery' then p_status in ('completed', 'cancelled')
    else false
  end;
  if not v_ok then
    raise exception 'Ese cambio de estado no está permitido.';
  end if;

  if o.payment_method = 'transfer' and o.payment_status <> 'paid'
     and p_status in ('preparing', 'ready', 'out_for_delivery', 'completed')
     and coalesce((v_ord->>'transfer_requires_confirmation')::boolean, true) then
    raise exception 'Confirma el pago por transferencia antes de preparar el pedido.';
  end if;
  if p_status = 'cancelled' and coalesce(btrim(p_note), '') = '' then
    raise exception 'Escribe el motivo de la cancelación.';
  end if;

  update public.orders set
    status = p_status,
    completed_at = case when p_status = 'completed' then now() else completed_at end,
    payment_status = case when p_status = 'completed' and payment_status in ('pending', 'proof_uploaded') then 'paid' else payment_status end,
    paid_at = case when p_status = 'completed' and paid_at is null then now() else paid_at end,
    confirmed_by = case when p_status = 'completed' and confirmed_by is null then auth.uid() else confirmed_by end,
    cancel_reason = case when p_status = 'cancelled' then btrim(p_note) else cancel_reason end
  where id = p_order;

  insert into public.order_events (order_id, status, note, actor_id)
  values (p_order, p_status, nullif(btrim(coalesce(p_note, '')), ''), auth.uid());
end $$;

create or replace function public.set_payment_status(p_order uuid, p_status public.payment_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
begin
  if not public.is_staff() then
    raise exception 'No tienes permiso para hacer esto.' using errcode = '42501';
  end if;
  select * into o from public.orders x where x.id = p_order for update;
  if not found then
    raise exception 'Pedido no encontrado.';
  end if;
  if o.status = 'cancelled' then
    raise exception 'El pedido está cancelado.';
  end if;

  if p_status = 'paid' then
    update public.orders set
      payment_status = 'paid', paid_at = now(), confirmed_by = auth.uid(),
      status = case when status = 'pending' then 'confirmed' else status end
    where id = p_order;
    insert into public.order_events (order_id, status, note, actor_id)
    values (p_order, case when o.status = 'pending' then 'confirmed' else o.status end,
            coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Pago confirmado'), auth.uid());
  elsif p_status = 'pending' then
    if coalesce(btrim(p_note), '') = '' then
      raise exception 'Escribe por qué se rechaza el comprobante.';
    end if;
    update public.orders set payment_status = 'pending', payment_proof_path = null, paid_at = null where id = p_order;
    insert into public.order_events (order_id, status, note, actor_id)
    values (p_order, o.status, 'Comprobante rechazado: ' || btrim(p_note), auth.uid());
  else
    raise exception 'Estado de pago no permitido.';
  end if;
end $$;

-- ───────── Administración (solo administrador) ─────────
create or replace function public.adjust_points(p_user uuid, p_delta integer, p_note text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_balance integer;
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede ajustar puntos.' using errcode = '42501';
  end if;
  if p_delta = 0 then
    raise exception 'El ajuste no puede ser cero.';
  end if;
  if coalesce(btrim(p_note), '') = '' then
    raise exception 'Escribe el motivo del ajuste.';
  end if;
  insert into public.loyalty_ledger (user_id, delta, reason, note, created_by)
  values (p_user, p_delta, 'adjust', btrim(p_note), auth.uid());
  select pr.points_balance into v_balance from public.profiles pr where pr.id = p_user;
  return v_balance;
end $$;

create or replace function public.set_user_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede cambiar roles.' using errcode = '42501';
  end if;
  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'No puedes quitarte tu propio acceso de administrador.';
  end if;
  update public.profiles set role = p_role where id = p_user;
end $$;
