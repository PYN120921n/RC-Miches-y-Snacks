-- Precios, puntos, existencias y vencimiento de transferencias. Todo se revierte.
begin;
do $$
declare
  cat uuid; prod uuid; cli uuid; adm uuid; ped uuid; q jsonb; item jsonb; saldo int; antes int; n int; st text;
begin
  insert into public.categories (slug, name) values ('prueba', 'Prueba') returning id into cat;
  insert into public.products (slug, category_id, name, price, track_stock, stock_quantity) values ('prueba', cat, 'Prueba', 100, true, 5) returning id into prod;
  insert into public.rewards (product_id, points_cost) values (prod, 15);
  insert into auth.users (raw_user_meta_data) values ('{"full_name":"Ana","phone":"9990000001"}') returning id into cli;
  insert into auth.users (raw_user_meta_data) values ('{"full_name":"Admin","phone":"9990000002"}') returning id into adm;
  update public.profiles set role = 'admin' where id = adm;
  perform set_config('test.uid', adm::text, true);
  item := jsonb_build_object('product_id', prod, 'quantity', 2);

  q := public.quote_order(jsonb_build_object('channel', 'pos', 'items', jsonb_build_array(item)));
  assert (q->>'total')::numeric = 200, 'precio: ' || q::text;

  select points_balance into antes from public.profiles where id = cli;
  ped := (public.create_order(jsonb_build_object('channel', 'pos', 'user_id', cli, 'items', jsonb_build_array(item)))->>'id')::uuid;
  select stock_quantity into n from public.products where id = prod;
  assert n = 3, 'existencias tras vender: ' || n;
  select points_balance into saldo from public.profiles where id = cli;
  assert saldo = antes + 20, 'puntos ganados: ' || saldo;

  begin
    perform public.create_order(jsonb_build_object('channel', 'pos', 'items', jsonb_build_array(item || '{"quantity":4}')));
    raise exception 'SOBREVENTA';
  exception when others then
    if sqlerrm = 'SOBREVENTA' then raise; end if;
  end;

  q := public.quote_order(jsonb_build_object('channel', 'pos', 'user_id', cli, 'items', jsonb_build_array(item || '{"redeem":true,"quantity":3}')));
  assert jsonb_array_length(q->'issues') > 0, 'dejó canjear sin saldo';

  ped := (public.create_order(jsonb_build_object('channel', 'pos', 'user_id', cli, 'items', jsonb_build_array(item || '{"redeem":true,"quantity":1}')))->>'id')::uuid;
  update public.orders set status = 'cancelled' where id = ped;
  select stock_quantity into n from public.products where id = prod;
  assert n = 3, 'cancelar no devolvió existencias: ' || n;
  select points_balance into n from public.profiles where id = cli;
  assert n = saldo, 'cancelar no devolvió puntos: ' || n;

  insert into public.settings (key, value) values ('ordering', '{"transfer_expire_minutes":30}')
    on conflict (key) do update set value = public.settings.value || excluded.value;
  insert into public.orders (number, code, channel, fulfillment, payment_method, customer_name, customer_phone, subtotal, total, created_at)
    values (999999, 'T-1', 'web', 'pickup', 'transfer', 'Ana', '9990000001', 100, 100, now() - interval '1 hour') returning id into ped;
  perform public.expire_transfer_orders();
  select status::text into st from public.orders where id = ped;
  assert st = 'cancelled', 'transferencia vencida sigue en ' || st;
  raise notice 'TODO BIEN';
end $$;
rollback;
