# RC Miches y Antojitos

Tienda en línea, pedidos, mostrador (POS) y puntos de lealtad para **RC Miches y Antojitos** (Yaxkukul, Yucatán).
Desarrollado por **CR-Systems** con **Next.js 16 + React 19 + TypeScript + Tailwind CSS 4 + Supabase**.

> **Importante:** este proyecto se entregó sin ejecutar compilación ni pruebas. Antes de usarlo corre
> `npm install`, `npm run typecheck`, `npm run lint` y `npm run build`, y recorre los flujos de la sección
> «Lista de verificación». Si algo falla, suele ser un ajuste menor.

## Qué incluye

**Para los clientes**
- Menú con categorías, búsqueda y productos personalizables (tamaño, escarchado, picante, extras…).
- Carrito, pedido **para recoger o a domicilio** por zona, con horario inmediato o programado.
- Pago por **transferencia** (datos bancarios, copiar CLABE y subir comprobante) o **efectivo** al recibir/recoger (con cálculo de cambio).
- Cuentas de cliente: historial, datos guardados y **puntos de lealtad canjeables por productos**.
- Seguimiento del pedido con enlace privado (también sin cuenta), aviso por WhatsApp y actualización automática.
- Confirmación de mayoría de edad para bebidas con alcohol.

**Para el negocio (Panel `/admin`)**
- Resumen del día, pedidos en **tiempo real** con aviso sonoro, y botón para pausar pedidos.
- Confirmación/rechazo de comprobantes, cambios de estado, cancelaciones con motivo, avisos por WhatsApp e impresión de tickets (80 mm).
- **Mostrador (POS)**: ventas en tienda, efectivo/transferencia/tarjeta, descuento, puntos del cliente.
- Productos, categorías (con color), grupos de opciones reutilizables, existencias, premios, zonas de envío.
- Clientes, ajuste de puntos y roles (cliente / personal / administración).
- Reportes por periodo con exportación a CSV.
- **Configuración sin código**: datos del negocio, horarios, festivos, reglas de pedido, métodos de pago, datos bancarios, puntos, textos de portada y avisos.

## Puesta en marcha

### 1. Supabase
1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor** ejecuta, **en este orden**, los archivos de `supabase/migrations/`:
   `…0001_schema.sql` → `…0002_functions.sql` → `…0003_security_and_defaults.sql`.
   (O con la CLI: `supabase link` y `supabase db push`.)
3. *(Opcional)* ejecuta `supabase/seed.sql` para cargar un catálogo de ejemplo (productos, opciones, premios y zonas con precios ilustrativos).
4. **Authentication → URL Configuration**: Site URL = la URL de tu sitio; agrega a *Redirect URLs*: `https://TU-DOMINIO/auth/callback` y `http://localhost:3000/auth/callback`.
5. **Correo:** las cuentas nuevas no necesitan confirmación (el servidor las crea ya confirmadas). Configura un SMTP propio para recuperar contraseñas.
6. Copia de **Project Settings → API**: URL, clave pública (anon/publishable) y clave secreta (service_role).

### 2. Variables de entorno
```bash
cp .env .env.local
# completa NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY y NEXT_PUBLIC_SITE_URL
```
La clave `service_role` **nunca** debe ir en el navegador ni en Git; solo la usa el servidor.

### 3. Ejecutar
```bash
npm install
npm run dev        # http://localhost:3000
```

### 4. Crear la primera cuenta de administración
1. Regístrate en `/registro`.
2. En el SQL Editor ejecuta `supabase/make_admin.sql` cambiando el correo.
3. Entra a `/admin`. Desde **Clientes** puedes dar rol de *personal* (mostrador y pedidos) a tu equipo.

### 5. Configura el negocio (Admin → Configuración)
- [ ] Datos del negocio y WhatsApp.
- [ ] **Datos bancarios** (CLABE, banco, titular) para transferencias.
- [ ] Horario semanal y días de descanso.
- [ ] Días y horas de entrega (por defecto: sábados y domingos, según el flyer) y **Zonas de envío** con su costo.
- [ ] Productos, fotos, opciones y existencias. Marca los productos con alcohol.
- [ ] Puntos: cuánto vale cada punto, bono de bienvenida y premios (en cada producto, «Más opciones»).

### 6. Despliegue (Vercel)
Importa el repositorio, define las 4 variables de entorno y despliega. Cambia `NEXT_PUBLIC_SITE_URL` por tu dominio y actualiza las URLs en Supabase Auth.

## Lista de verificación (recomendada tras instalar)
1. `npm run typecheck`, `npm run lint` y `npm run build` sin errores.
2. Como invitado: agrega una michelada con opciones, pide **recoger + efectivo**, revisa la página de seguimiento.
3. Pide **envío + transferencia**: debe mostrar datos bancarios y permitir subir comprobante.
4. En `/admin/pedidos`: confirma el pago, avanza hasta «Entregado» y verifica que el cliente (con cuenta) reciba sus puntos.
5. Canjea un premio con puntos; cancela ese pedido y comprueba que los puntos regresan.
6. Prueba el mostrador (`/admin/pos`), el ticket impreso y la exportación CSV.
7. Cambia horarios/zonas en Configuración y comprueba que el checkout los respete.

## Cómo está construido

- **Los precios los calcula la base de datos.** `quote_order` y `create_order` (SQL) validan productos, opciones, existencias, zona, horarios, pedido mínimo, puntos y mayoría de edad. Solo el servidor (`service_role`) puede ejecutarlas; el navegador nunca fija un precio.
- **RLS en todas las tablas** y permisos mínimos. Los clientes solo ven lo suyo; el personal ve pedidos; solo administración cambia catálogo y configuración. Los datos bancarios son una configuración privada.
- **Pedidos**: estados `pendiente → confirmado → preparando → listo → (en camino) → completado` o `cancelado`, con transiciones validadas en SQL (`set_order_status`). Con transferencia no se prepara hasta confirmar el pago (configurable).
- **Puntos**: libro mayor (`loyalty_ledger`) → saldo del perfil por trigger. Se abonan al completar el pedido; los canjes se reservan al pedir y se devuelven si se cancela.
- **Horarios**: `src/lib/schedule.ts` genera los horarios y replica en TypeScript las reglas de `is_open_at` / `delivery_ok_at` (SQL). Si cambias una, cambia la otra.
- **Auditoría**: cambios de configuración, productos, zonas, premios y roles quedan en `audit_log`.
- **Tiempo real**: el panel escucha la tabla `orders` con Supabase Realtime.

```
src/
  app/            Rutas: (store) tienda · (auth) acceso · admin · ticket · auth/callback
  actions/        Acciones de servidor (pedidos, catálogo, configuración, cuenta)
  components/     ui/ (base) · store/ · admin/
  lib/            supabase/ · settings · schedule · cart · utils · data · auth
  proxy.ts        Sesión de Supabase y protección de /admin y /cuenta
supabase/
  migrations/     Esquema, funciones y reglas, seguridad y configuración inicial
  seed.sql        Catálogo de ejemplo (opcional)
docs/ESTANDARES.md  Estándares, accesibilidad, privacidad y seguridad
```

## Personalizar el diseño
Los colores, tipografías y sombras están en `src/app/globals.css` (bloque `@theme`). Los textos de la portada, avisos y el resto del negocio se editan desde Configuración. El sitio está en español (es-MX); los textos viven en los componentes.

## Estándares
Resumen en [`docs/ESTANDARES.md`](docs/ESTANDARES.md): accesibilidad (WCAG 2.2 AA / ISO/IEC 40500), usabilidad (ISO 9241), calidad de software (ISO/IEC 25010), seguridad de la información (prácticas alineadas a ISO/IEC 27001), privacidad (LFPDPPP) y formatos ISO 8601 / 4217. Es una **alineación de diseño**, no una certificación: certificar requiere una auditoría formal.

## Notas legales y operativas
- **Bebidas con alcohol**: la venta y el envío requieren el permiso/licencia que corresponda en tu municipio. El sistema pide confirmar mayoría de edad, pero no sustituye tus obligaciones. Puedes desactivar el envío de alcohol en Configuración.
- **Aviso de privacidad y Términos** son plantillas razonables; revísalos con un asesor legal antes de publicar.
- Los precios, puntos y costos de envío del `seed.sql` son ilustrativos.

## Ideas para después
Pagos en línea (Mercado Pago/Stripe), SPEI con conciliación automática, WhatsApp Business API para avisos automáticos, cupones, puntos por cumpleaños, impresión directa en térmica, PWA con modo sin conexión para el mostrador.

---
© CR-Systems. Todos los derechos reservados.
