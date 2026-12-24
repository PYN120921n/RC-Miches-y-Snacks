# Estándares y buenas prácticas

Este documento resume **cómo está alineado el proyecto** con estándares relevantes. Es una alineación de diseño y de implementación, **no una certificación**: certificarse (por ejemplo ISO/IEC 27001) exige un sistema de gestión, políticas y una auditoría formal del negocio y su operación.

| Estándar / marco | Cómo se aplica en el proyecto |
|---|---|
| **WCAG 2.2 nivel AA** (base de **ISO/IEC 40500**) | Contraste ≥ 4.5:1 en texto (paleta calculada), foco visible de 3 px, objetivos táctiles ≥ 44 px, etiquetas siempre visibles, `autocomplete` en formularios (1.3.5), enlace «Saltar al contenido», jerarquía de encabezados y landmarks, diálogos nativos `<dialog>` con foco atrapado y Esc, avisos `aria-live`, `prefers-reduced-motion`, contraseña con botón «mostrar» y pegado permitido (3.3.8), no se transmite información solo por color. |
| **ISO 9241-210 / 9241-110** (usabilidad y diseño centrado en la persona) | Flujo de pedido en 5 pasos con resumen siempre visible, mensajes de error en lenguaje claro, valores predeterminados útiles, datos guardados para la próxima compra, navegación inferior en móvil, estados de carga, confirmaciones en acciones destructivas. |
| **ISO/IEC 25010** (calidad del producto software) | Adecuación funcional (reglas de negocio en SQL), fiabilidad (transacciones atómicas, límites anti-sobreventa), seguridad (abajo), mantenibilidad (TypeScript estricto, capas separadas, configuración en datos), portabilidad (Supabase estándar/PostgreSQL), usabilidad (arriba), eficiencia (imágenes optimizadas, fuentes autoalojadas, JS mínimo en el cliente). |
| **ISO/IEC 27001 / 27002** (seguridad de la información, controles de referencia) | Control de acceso por roles y **RLS** en todas las tablas (A.5.15, A.8.3); mínimo privilegio en permisos de base de datos; secretos solo en servidor (A.8.24); registro de eventos (`audit_log`, `order_events`) (A.8.15); validación de entradas en servidor con esquemas (A.8.28); prevención de redirecciones abiertas; verificación del tipo real de archivos subidos; URLs firmadas y de corta duración para comprobantes; cabeceras de seguridad (CSP, HSTS, X-Frame-Options, etc.); señuelo anti-bots y límite de pedidos activos por teléfono; CSV protegido contra inyección de fórmulas. |
| **LFPDPPP** (México) y principios de **ISO/IEC 29100 / 27701** | Aviso de privacidad, consentimiento explícito en registro y pedido, minimización de datos, derechos ARCO desde «Mi cuenta» (descargar y eliminar datos), solo almacenamiento esencial (sin cookies publicitarias), comprobantes en almacenamiento privado. |
| **ISO 8601 / ISO 4217 / ISO 3166 / ISO 639** | Fechas y horas en ISO 8601 (UTC en base de datos), moneda MXN, país MX, idioma `es-MX`. |
| **Ciclo de vida del software (ISO/IEC/IEEE 12207, como referencia)** | Migraciones versionadas, configuración por entorno, CI (`.github/workflows/ci.yml`), documentación operativa. |

## Pendientes para un cumplimiento formal
- Política de privacidad revisada por un abogado y registro de tratamientos.
- Respaldos programados y prueba de restauración (Supabase → Backups / PITR).
- Plan de respuesta a incidentes y rotación de claves.
- Revisión de accesibilidad con usuarios y lectores de pantalla (NVDA / VoiceOver).
- Endurecer la CSP con *nonces* (hoy permite scripts en línea de Next.js; ver `next.config.ts`).
- Autenticación de dos factores para cuentas de administración (Supabase MFA).
- Pruebas automatizadas de la lógica de horarios y de las funciones SQL.
