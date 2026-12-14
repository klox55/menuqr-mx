-- 19: "¿Olvidaste tu contraseña?" más seguro.
--  * Interruptor en el súper panel para prender / apagar la recuperación de contraseña de las tiendas.
--  * La cuenta del súper administrador NUNCA se puede recuperar por correo.
-- Se hace del lado del servidor con un "hook" de Supabase Auth: aunque alguien se salte la página,
-- el enlace del correo no abre sesión si la recuperación está apagada o si la cuenta es de un súper admin.
-- Se puede correr más de una vez sin problema.
--
-- DESPUÉS DE CORRERLO, una sola vez:
--   Supabase → Authentication → Hooks → "Customize Access Token (JWT) Claims" → Add hook
--   Tipo: Postgres · Schema: public · Function: hook_recuperar_clave → Create / Save.
--
-- Si el súper admin olvida su contraseña: apaga ese hook un momento, pide el enlace, cambia la contraseña
-- y vuelve a prender el hook.

alter table public.ajustes add column if not exists recuperar_clave boolean not null default true;

-- ¿Está prendido "¿Olvidaste tu contraseña?"? (lo usa el panel de tiendas para mostrar u ocultar el enlace)
create or replace function public.recuperar_clave_activa() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select recuperar_clave from public.ajustes where id), true);
$$;
revoke execute on function public.recuperar_clave_activa() from public;
grant execute on function public.recuperar_clave_activa() to anon, authenticated;

-- El súper admin lo prende o lo apaga.
create or replace function public.super_fijar_recuperar_clave(p_activa boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.es_super() then raise exception 'Solo el súper administrador puede cambiar esto'; end if;
  insert into public.ajustes (id, recuperar_clave, actualizado) values (true, coalesce(p_activa, true), now())
  on conflict (id) do update set recuperar_clave = excluded.recuperar_clave, actualizado = now();
end $$;
revoke execute on function public.super_fijar_recuperar_clave(boolean) from public, anon;
grant execute on function public.super_fijar_recuperar_clave(boolean) to authenticated;

-- Hook de Supabase Auth (Custom Access Token): corre cada vez que se va a abrir una sesión.
-- Si la sesión viene de un enlace de recuperación y (está apagada o la cuenta es de súper admin), la rechaza.
-- Cualquier otra forma de entrar (correo + contraseña, renovar sesión, etc.) pasa sin cambios.
create or replace function public.hook_recuperar_clave(event jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  metodo text := event->>'authentication_method';
  uid uuid := nullif(event->>'user_id', '')::uuid;
begin
  if metodo = 'recovery' then
    if exists (select 1 from public.superadmins s where s.user_id = uid) then
      return jsonb_build_object('error', jsonb_build_object('http_code', 403,
        'message', 'La recuperación por correo está bloqueada para esta cuenta.'));
    end if;
    if not coalesce((select recuperar_clave from public.ajustes where id), true) then
      return jsonb_build_object('error', jsonb_build_object('http_code', 403,
        'message', 'La recuperación de contraseña está apagada. Pide ayuda al administrador.'));
    end if;
  end if;
  return jsonb_build_object('claims', event->'claims');
end $$;
revoke execute on function public.hook_recuperar_clave(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_recuperar_clave(jsonb) to supabase_auth_admin;
