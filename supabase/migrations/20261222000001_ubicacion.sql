-- Corrige los datos de ejemplo del negocio; no toca lo que ya se haya editado en el panel.
update public.settings
set value = value || jsonb_build_object(
  'city', 'Tixkuncheil, Baca, Yucatán',
  'address', 'Calle 20 x 19 y 21, tienda Los 2 Hermanos, frente al parque',
  'description', replace(value->>'description', 'Yaxkukul', 'Tixkuncheil'),
  'postal_code', '97452',
  'coords', '21.0799, -89.3976')
where key = 'business' and value->>'city' = 'Yaxkukul, Yucatán';
