# Cambios

## 24 de diciembre de 2026
- Pago en línea con Mercado Pago (opcional): pon `MERCADOPAGO_ACCESS_TOKEN` y un `NEXT_PUBLIC_SITE_URL` https.
- Al tocar «Aceptar» se abre la comanda para imprimir.
- Los errores del navegador quedan en los logs del servidor.
- Sin foto de perfil ni selector de tema (sigue el modo claro u oscuro del teléfono).
Ejecuta `supabase/migrations/20261224000001_registros_y_limpieza.sql`.

- Botón «Pedir lo mismo» en los pedidos entregados.
- Clientes → «Enviar promoción» por WhatsApp, solo a quienes aceptaron.
- Actividad en lenguaje normal y sin restos del aviso del repartidor.
- Límite de 5 registros por hora por conexión.
- Pruebas de precios, puntos, existencias y vencimiento (`supabase/tests`, también en CI).

## 23 de diciembre de 2026
Antes de desplegar, ejecuta `supabase/migrations/20261223000001_vencer_transferencias.sql` en el SQL Editor.

- Pedidos y reparto con un solo botón por pedido; historial aparte.
- Checkout más corto al recoger y con cuenta iniciada.
- Cuentas nuevas sin confirmación por correo.
- Mostrador: «Recibido» vacío significa pago exacto.
- Cancelación opcional de transferencias sin comprobante (Configuración → Pedidos; 0 = apagada).
- Correcciones: aviso al subir un comprobante, redirección insegura del login, filtro de comprobantes y cobro de transferencias en reparto.
- «Canjear» solo se activa si alcanzan los puntos.
- El checkout dice qué producto ya no está disponible y deja quitarlo.
- Al crear la cuenta se vuelve a donde estabas.
- Un WhatsApp ya no se puede repetir en cuentas nuevas.
- Se quitó la pantalla Recompensas; el canje se edita en cada producto.
- Resumen del panel más corto, zonas y categorías plegadas y «Más opciones» en productos.

## Antes de desplegar
1. Aplica las migraciones `20261221000001_avatars.sql` y `20261221000002_theme.sql` (`supabase db push`).
2. En Configuración → Portada y avisos, elige el tema para visitantes nuevos.

## Qué se agregó
- Temas: RC claro y oscuro (según el logo), clásicos claro y oscuro, y automático. Se guardan en el dispositivo y en la cuenta.
- Cuenta: foto de perfil, cambio de contraseña y acceso a «Mi cuenta» desde el panel.
- Menos errores: doble toque al avanzar pedidos, confirmación al pausar pedidos y al marcar pagos, CLABE validada, aviso de cambios sin guardar y rueda del mouse bloqueada en campos numéricos.
- Tickets: mensaje al pie y ancho del papel (58 u 80 mm) configurables en Datos del negocio.
- Punto de venta: avisa si cierras o recargas con una venta a medias.
- Seguimiento del cliente: se actualiza cada 10 s, muestra «Visto por el negocio» y puede activar avisos sonoros y notificaciones.
- Reparto (`/admin/reparto`): el repartidor (cuenta de personal) ve sus entregas, llama o escribe por WhatsApp, avisa al cliente desde la app y marca entregado. Aplica también `20261221000003_tracking.sql`.
- Notificaciones push al cliente (cambio de estado, pago y aviso del repartidor), también con la página cerrada. Pasos: `npm install`, genera llaves con `npx web-push generate-vapid-keys`, llena las 3 variables VAPID de `.env.example` y aplica `20261221000004_push.sql`.
- Push al personal por pedido nuevo (activa «Avisos» en el panel; aplica `20261221000005_staff_push.sql`), corte de caja (`/admin/caja`), actividad del sistema (`/admin/actividad`, solo administración) y botón «Abrir en Maps» en Reparto.

## Estabilidad
- Corregidos 2 errores de lint que hacían fallar la integración continua (avisos y punto de venta).
- Pantalla de carga en la tienda.
- `/api/health` para monitorear que la aplicación responda.

## Ubicación y SEO local
- Mapa (Leaflet + OpenStreetMap) al pedir a domicilio; ruta a Google Maps en pedidos y reparto.
- Datos estructurados, metadatos y ubicación del negocio editables en Configuración.
- **Aplica** `supabase/migrations/20261222000001_ubicacion.sql`.
