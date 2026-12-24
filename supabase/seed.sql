-- ============================================================================
-- RC Miches y Antojitos · Catálogo de EJEMPLO (opcional)
-- Desarrollado por CR-Systems
-- ----------------------------------------------------------------------------
-- Sirve para ver el sitio funcionando desde el primer minuto. Los precios,
-- puntos y zonas son ilustrativos: cámbialos en Admin → Productos / Recompensas / Zonas.
-- Se puede ejecutar una sola vez (si ya hay categorías, no hace nada).
-- ============================================================================
do $$
declare
  c_mich uuid; c_sab uuid; c_fru uuid; c_cha uuid; c_gom uuid;
  g_tam uuid; g_esc uuid; g_extm uuid; g_sab uuid; g_pic uuid; g_extb uuid;
  g_fruta uuid; g_chile uuid; g_extf uuid; g_gtam uuid; g_gom uuid;
  p uuid;
begin
  if exists (select 1 from public.categories) then
    raise notice 'Ya existen categorías: se omite el catálogo de ejemplo.';
    return;
  end if;

  -- ───────── Categorías ─────────
  insert into public.categories (slug, name, description, emoji, color, sort_order) values
    ('micheladas', 'Micheladas', 'Preparadas al momento, con el escarchado que prefieras.', '🍹', '#F6D9C4', 1) returning id into c_mich;
  insert into public.categories (slug, name, description, emoji, color, sort_order) values
    ('sabritas-preparadas', 'Sabritas preparadas', 'Tu bolsa favorita con todo el antojo encima.', '🥔', '#FFE7A8', 2) returning id into c_sab;
  insert into public.categories (slug, name, description, emoji, color, sort_order) values
    ('frutas-con-chamoy', 'Frutas con chamoy', 'Fruta fresca con chamoy, limón y chile.', '🥭', '#FFD1C7', 3) returning id into c_fru;
  insert into public.categories (slug, name, description, emoji, color, sort_order) values
    ('charritos-preparados', 'Charritos preparados', 'Crujientes, picositos y bien cargados.', '🌶️', '#FFE0B8', 4) returning id into c_cha;
  insert into public.categories (slug, name, description, emoji, color, sort_order) values
    ('gomitas-con-chamoy', 'Gomitas con chamoy', 'Dulces, enchiladas y con mucho chamoy.', '🍬', '#F9C9E2', 5) returning id into c_gom;

  -- ───────── Grupos de opciones reutilizables ─────────
  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Tamaño', null, 1, 1, 1) returning id into g_tam;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_tam, 'Chica (12 oz)', 0, true, 1), (g_tam, 'Mediana (16 oz)', 10, false, 2), (g_tam, 'Grande (24 oz)', 20, false, 3);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Escarchado', 'El borde del vaso.', 1, 1, 2) returning id into g_esc;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_esc, 'Tajín', 0, true, 1), (g_esc, 'Chamoy', 0, false, 2), (g_esc, 'Sal y limón', 0, false, 3), (g_esc, 'Sin escarchar', 0, false, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Extras de michelada', null, 0, 3, 3) returning id into g_extm;
  insert into public.options (group_id, name, price_delta, sort_order) values
    (g_extm, 'Chamoy extra', 5, 1), (g_extm, 'Gomitas', 10, 2), (g_extm, 'Pulparindo', 8, 3), (g_extm, 'Cacahuates japoneses', 8, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Sabor de la bolsa', null, 1, 1, 4) returning id into g_sab;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_sab, 'Sabritas originales', 0, true, 1), (g_sab, 'Adobadas', 0, false, 2), (g_sab, 'Limón', 0, false, 3), (g_sab, 'Flamas', 0, false, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Nivel de picante', null, 1, 1, 5) returning id into g_pic;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_pic, 'Sin chile', 0, false, 1), (g_pic, 'Poco', 0, true, 2), (g_pic, 'Medio', 0, false, 3), (g_pic, 'Mucho', 0, false, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Extras de botana', null, 0, 4, 6) returning id into g_extb;
  insert into public.options (group_id, name, price_delta, sort_order) values
    (g_extb, 'Cueritos', 10, 1), (g_extb, 'Pepino y jícama', 8, 2), (g_extb, 'Cacahuates', 6, 3), (g_extb, 'Queso', 10, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Elige tus frutas', 'Hasta 3.', 1, 3, 7) returning id into g_fruta;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_fruta, 'Mango', 0, true, 1), (g_fruta, 'Pepino', 0, false, 2), (g_fruta, 'Jícama', 0, false, 3), (g_fruta, 'Sandía', 0, false, 4), (g_fruta, 'Piña', 0, false, 5);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Chile y limón', null, 1, 1, 8) returning id into g_chile;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_chile, 'Tajín', 0, true, 1), (g_chile, 'Chile en polvo', 0, false, 2), (g_chile, 'Solo limón', 0, false, 3), (g_chile, 'Sin chile', 0, false, 4);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Extras de fruta', null, 0, 3, 9) returning id into g_extf;
  insert into public.options (group_id, name, price_delta, sort_order) values
    (g_extf, 'Chamoy extra', 5, 1), (g_extf, 'Pulparindo', 8, 2), (g_extf, 'Gomitas', 10, 3);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Tamaño del vaso', null, 1, 1, 10) returning id into g_gtam;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_gtam, 'Chico (8 oz)', 0, true, 1), (g_gtam, 'Grande (12 oz)', 15, false, 2);

  insert into public.option_groups (name, description, min_select, max_select, sort_order)
    values ('Tipo de gomitas', 'Hasta 2.', 1, 2, 11) returning id into g_gom;
  insert into public.options (group_id, name, price_delta, is_default, sort_order) values
    (g_gom, 'Mix', 0, true, 1), (g_gom, 'Ositos', 0, false, 2), (g_gom, 'Aros de durazno', 0, false, 3), (g_gom, 'Picositas', 0, false, 4);

  -- ───────── Productos (precios de ejemplo) ─────────
  insert into public.products (category_id, slug, name, description, price, is_featured, contains_alcohol, badge, sort_order)
    values (c_mich, 'michelada-de-tamarindo', 'Michelada de tamarindo', 'Tamarindo, limón y salsas, escarchada a tu gusto.', 65, true, true, 'Favorita', 1) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_tam, 1), (p, g_esc, 2), (p, g_extm, 3);

  insert into public.products (category_id, slug, name, description, price, is_featured, contains_alcohol, sort_order)
    values (c_mich, 'michelada-de-frutos-rojos', 'Michelada de frutos rojos', 'Frutos rojos, limón y chile con el escarchado que elijas.', 70, true, true, 2) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_tam, 1), (p, g_esc, 2), (p, g_extm, 3);

  insert into public.products (category_id, slug, name, description, price, sort_order)
    values (c_mich, 'miche-sin-alcohol', 'Miche sin alcohol', 'La misma mezcla de tamarindo, sin cerveza.', 55, 3) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_tam, 1), (p, g_esc, 2), (p, g_extm, 3);
  insert into public.rewards (product_id, points_cost, sort_order) values (p, 55, 4);

  insert into public.products (category_id, slug, name, description, price, is_featured, sort_order)
    values (c_sab, 'sabritas-preparadas', 'Sabritas preparadas', 'Con chamoy, pepino, jícama, limón y salsa. A tu nivel de picante.', 45, true, 1) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_sab, 1), (p, g_pic, 2), (p, g_extb, 3);
  insert into public.rewards (product_id, points_cost, sort_order) values (p, 45, 2);

  insert into public.products (category_id, slug, name, description, price, sort_order)
    values (c_sab, 'doritos-preparados', 'Doritos preparados', 'Doritos con todo el antojo encima.', 50, 2) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_pic, 1), (p, g_extb, 2);

  insert into public.products (category_id, slug, name, description, price, sort_order)
    values (c_cha, 'charritos-preparados', 'Charritos preparados', 'Charritos con chamoy, limón y salsa.', 40, 1) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_pic, 1), (p, g_extb, 2);
  insert into public.rewards (product_id, points_cost, sort_order) values (p, 40, 3);

  insert into public.products (category_id, slug, name, description, price, is_featured, sort_order)
    values (c_fru, 'fruta-con-chamoy', 'Fruta con chamoy', 'Vaso de fruta fresca con chamoy, limón y chile.', 45, true, 1) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_fruta, 1), (p, g_chile, 2), (p, g_extf, 3);
  insert into public.rewards (product_id, points_cost, sort_order) values (p, 45, 1);

  insert into public.products (category_id, slug, name, description, price, sort_order)
    values (c_fru, 'mangonada', 'Mangonada', 'Mango helado con chamoy, chile y tamarindo.', 55, 2) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_chile, 1), (p, g_extf, 2);

  insert into public.products (category_id, slug, name, description, price, is_featured, sort_order)
    values (c_gom, 'gomitas-con-chamoy', 'Gomitas con chamoy', 'Gomitas bañadas en chamoy y chile.', 35, true, 1) returning id into p;
  insert into public.product_option_groups (product_id, group_id, sort_order) values (p, g_gtam, 1), (p, g_gom, 2);
  insert into public.rewards (product_id, points_cost, sort_order) values (p, 35, 5);

  -- ───────── Zonas de envío (costos de ejemplo; días: los generales de Configuración) ─────────
  insert into public.delivery_zones (name, fee, min_order, eta_minutes, sort_order) values
    ('Yaxkukul', 10, 0, 30, 1),
    ('Tixkuncheil', 25, 60, 45, 2),
    ('Baca', 30, 60, 50, 3),
    ('Nolo', 30, 60, 50, 4);
end $$;
