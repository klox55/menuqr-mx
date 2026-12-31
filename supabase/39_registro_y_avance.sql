-- 39: Registro de 3 pasos, ejemplos, juego que espera al primer pedido y avance de cada tienda
--  Se puede correr más de una vez. No cambia ninguna tienda que ya existe.
--  * ajustes.registro: switches del súper panel para las tiendas nuevas:
--      { "pasos3": true, "ejemplos": true, "juego_espera": true, "avance": true }
--  * El envío ya no nace en $25: cada negocio escribe el suyo antes de publicar.
--  * preferencias.juego_espera (solo tiendas nuevas): el juego de la mascota aparece después de su primer pedido real.
--  * super_avance: publicó, compartió, primer pedido y si sigue activa a las 4 semanas.

alter table public.ajustes add column if not exists registro jsonb not null
  default '{"pasos3":true,"ejemplos":true,"juego_espera":true,"avance":true}'::jsonb;
alter table public.tiendas alter column envio set default '{}'::jsonb;

create or replace function public.plataforma_registro() returns jsonb
language sql stable security definer set search_path = public as $$
  select '{"pasos3":true,"ejemplos":true,"juego_espera":true,"avance":true}'::jsonb || coalesce((select registro from public.ajustes where id), '{}'::jsonb);
$$;

create or replace function public.super_fijar_registro(p_clave text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_super() then raise exception 'Solo el súper administrador puede cambiar esto'; end if;
  if p_clave is null or p_clave not in ('pasos3','ejemplos','juego_espera','avance') then raise exception 'Esa opción no existe'; end if;
  insert into public.ajustes (id, registro, actualizado) values (true, public.plataforma_registro() || jsonb_build_object(p_clave, coalesce(p_on, true)), now())
  on conflict (id) do update set registro = excluded.registro, actualizado = now();
  return public.plataforma_registro();
end $$;

-- Con el primer pedido real, el juego de la mascota deja de esperar (el pedido de prueba no cuenta; ver migración 40)
alter table public.pedidos add column if not exists prueba boolean not null default false;
create or replace function public.juego_ya_no_espera() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.prueba then
    update public.tiendas set preferencias = preferencias - 'juego_espera'
      where id = new.tienda_id and preferencias ? 'juego_espera';
  end if;
  return null;
end $$;
drop trigger if exists juego_ya_no_espera on public.pedidos;
create trigger juego_ya_no_espera after insert on public.pedidos for each row execute function public.juego_ya_no_espera();

create or replace function public.super_avance() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(r), '[]'::json) from (
    select t.id, t.creado,
      coalesce((t.preferencias->>'publicada') is not null, false)
        or exists (select 1 from public.platillos p where p.tienda_id = t.id and p.disponible) as publico,
      coalesce((t.preferencias->>'compartio') is not null, false)
        or (select count(distinct e.sesion) from public.eventos e where e.tienda_id = t.id and e.tipo = 'visita') >= 3 as compartio,
      (select min(p.creado) from public.pedidos p where p.tienda_id = t.id and not p.prueba) as primer_pedido,
      case when t.creado < now() - interval '28 days' then
        exists (select 1 from public.pedidos p where p.tienda_id = t.id and not p.prueba and p.creado > now() - interval '14 days')
        or (select count(*) from public.eventos e where e.tienda_id = t.id and e.tipo = 'visita' and e.creado > now() - interval '14 days') >= 5
      end as activa
    from public.tiendas t where public.es_super()
  ) r;
$$;

revoke execute on function public.super_fijar_registro(text, boolean), public.super_avance() from public, anon;
grant execute on function public.plataforma_registro() to anon, authenticated;
grant execute on function public.super_fijar_registro(text, boolean), public.super_avance() to authenticated;
revoke execute on function public.juego_ya_no_espera() from public, anon, authenticated;
