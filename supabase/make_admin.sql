-- Convierte una cuenta en ADMINISTRADORA.
-- 1) Crea la cuenta desde el sitio (/registro) y confirma el correo.
-- 2) Ejecuta esto en Supabase → SQL Editor cambiando el correo.
update public.profiles
   set role = 'admin'
 where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');

-- Para dar acceso de personal (mostrador y pedidos, sin configuración):
-- update public.profiles set role = 'staff' where id = (select id from auth.users where email = 'empleado@ejemplo.com');
