-- 44 · Tiendas que nacen a la medida (versión 2.5.0)
-- Agrega tres interruptores a "Tiendas nuevas" del súper panel: funciones según cómo vende, estilo al crear la tienda y panel nuevo.
-- No cambia ninguna tienda ni borra nada. Se puede correr más de una vez.

create or replace function public.plataforma_registro()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select '{"pasos3":true,"ejemplos":true,"juego_espera":true,"avance":true,"demo":true,"kits":true,"estilo":true,"ordenado":true}'::jsonb
    || coalesce((select registro from public.ajustes where id), '{}'::jsonb);
$function$;

create or replace function public.super_fijar_registro(p_clave text, p_on boolean)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.es_super() then raise exception 'Solo el súper administrador puede cambiar esto'; end if;
  if p_clave is null or p_clave not in ('pasos3','ejemplos','juego_espera','avance','demo','kits','estilo','ordenado') then raise exception 'Esa opción no existe'; end if;
  insert into public.ajustes (id, registro, actualizado) values (true, public.plataforma_registro() || jsonb_build_object(p_clave, coalesce(p_on, true)), now())
  on conflict (id) do update set registro = excluded.registro, actualizado = now();
  return public.plataforma_registro();
end $function$;

-- Comprobación: debe decir "Listo"
select case when public.plataforma_registro() ?& array['kits','estilo','ordenado'] then 'Listo' else 'Falta algo' end as resultado;
