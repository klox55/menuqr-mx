-- 30: Cupones sin límite para el equipo de la tienda (dueño, caja y súper admin)
--  Necesita la 24. Se puede correr más de una vez y no choca con la 27, 28 ni 29.
--  * Cuando el dueño, la caja o el súper admin tienen su sesión del panel abierta en el mismo navegador,
--    el menú les deja usar los códigos de descuento sin el límite total ni el límite por cliente,
--    y sin necesitar cuenta de cliente aunque el código diga "solo con cuenta".
--  * Siguen contando la pausa, las fechas, la compra mínima y "solo a domicilio".
--  * Los usos del equipo quedan marcados como "personal" y no le quitan usos a los clientes.
--  * El cupón sorpresa de la mascota tampoco se gasta cuando lo usa el equipo.
--  * El equipo ve una lista desplegable con los cupones activos de la tienda para aplicarlos sin escribir el código.
--  * Los clientes siguen con sus límites de siempre.

-- ---------- 1) ¿Quien está usando el menú es del equipo de esta tienda? ----------
-- es_miembro ya cuenta al dueño, a la caja y al súper admin. Sin sesión (auth.uid() vacío) siempre es "no".
create or replace function public.cupon_sin_limite(p_tienda uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and p_tienda is not null and public.es_miembro(p_tienda);
$$;

-- El menú pregunta para mostrar el aviso "Modo equipo"
create or replace function public.cupon_soy_equipo(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.cupon_sin_limite(t.id) from public.tiendas t where t.slug = p_slug), false);
$$;

-- ---------- 2) Los usos del equipo no cuentan para los límites ----------
alter table public.codigos_usos add column if not exists personal boolean not null default false;

create or replace function public.codigo_uso_personal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.personal := public.cupon_sin_limite((select c.tienda_id from public.codigos_descuento c where c.id = new.codigo_id));
  return new;
end $$;
drop trigger if exists codigo_uso_personal on public.codigos_usos;
create trigger codigo_uso_personal before insert on public.codigos_usos for each row execute function public.codigo_uso_personal();

-- ¿Por qué no se puede usar? (null = sí se puede). Igual que en la 24, pero:
--  * el equipo de la tienda se salta "agotado", "solo con cuenta" y "ya lo usaste";
--  * los usos del equipo no se cuentan para nadie más.
create or replace function public.codigo_motivo(c public.codigos_descuento, p_cuenta uuid, p_dis text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when not c.activo then 'pausado'
    when c.desde is not null and c.desde > public.hoy_mx() then 'aun_no'
    when c.hasta is not null and c.hasta < public.hoy_mx() then 'vencido'
    when public.cupon_sin_limite(c.tienda_id) then null
    when c.limite_total is not null and (select count(*) from public.codigos_usos u where u.codigo_id = c.id and not u.personal) >= c.limite_total then 'agotado'
    when c.solo_cuenta and p_cuenta is null then 'solo_cuenta'
    when c.limite_cliente is not null and (p_cuenta is not null or p_dis is not null)
         and (select count(*) from public.codigos_usos u where u.codigo_id = c.id and not u.personal
                and ((p_cuenta is not null and u.cuenta_id = p_cuenta) or (p_dis is not null and u.dispositivo = p_dis))) >= c.limite_cliente then 'ya_usado'
  end;
$$;

-- ---------- 3) Cupón sorpresa de la mascota: el equipo no lo gasta ----------
do $$ begin
  if to_regprocedure('public.mascota_premio_base(text,text,text,boolean)') is null then
    alter function public.mascota_premio(text, text, text, boolean) rename to mascota_premio_base;
  end if;
  if to_regprocedure('public.mascota_premio_usar_base(text,text,text,text,text)') is null then
    alter function public.mascota_premio_usar(text, text, text, text, text) rename to mascota_premio_usar_base;
  end if;
end $$;
revoke execute on function public.mascota_premio_base(text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.mascota_premio_usar_base(text, text, text, text, text) from public, anon, authenticated;

create or replace function public.mascota_premio(p_slug text, p_dispositivo text, p_token text default null, p_crear boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r json := public.mascota_premio_base(p_slug, p_dispositivo, p_token, p_crear);
begin
  if r is not null and (r->>'codigo') is not null and public.cupon_soy_equipo(p_slug) then
    return (r::jsonb || jsonb_build_object('usado', false, 'equipo', true))::json;
  end if;
  return r;
end $$;

create or replace function public.mascota_premio_usar(p_slug text, p_dispositivo text, p_token text, p_codigo text, p_pedido text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if public.cupon_soy_equipo(p_slug) then return true; end if;   -- el equipo lo puede volver a usar
  return public.mascota_premio_usar_base(p_slug, p_dispositivo, p_token, p_codigo, p_pedido);
end $$;

-- ---------- 4) Lista de los cupones de la tienda para el equipo ----------
-- Para elegirlos de una lista desplegable sin tener que saberse el código. Solo los que se pueden usar hoy.
create or replace function public.cupon_lista_equipo(p_slug text) returns json
language plpgsql stable security definer set search_path = public as $$
declare t public.tiendas;
begin
  select * into t from public.tiendas where slug = p_slug;
  if t.id is null or not public.cupon_sin_limite(t.id) then return '[]'::json; end if;
  return coalesce((select json_agg(json_build_object('codigo', c.codigo, 'tipo', c.tipo, 'valor', c.valor, 'minimo', c.minimo,
      'descripcion', c.descripcion, 'hasta', c.hasta) order by c.codigo)
    from public.codigos_descuento c
   where c.tienda_id = t.id and c.activo
     and (c.desde is null or c.desde <= public.hoy_mx()) and (c.hasta is null or c.hasta >= public.hoy_mx())), '[]'::json);
end $$;

-- ---------- 5) Permisos ----------
revoke execute on function public.cupon_sin_limite(uuid) from public, anon, authenticated;
revoke execute on function public.codigo_uso_personal() from public, anon, authenticated;
revoke execute on function public.codigo_motivo(public.codigos_descuento, uuid, text) from public, anon, authenticated;
revoke execute on function public.cupon_soy_equipo(text) from public, anon;
grant execute on function public.cupon_soy_equipo(text) to authenticated;
revoke execute on function public.cupon_lista_equipo(text) from public, anon;
grant execute on function public.cupon_lista_equipo(text) to authenticated;
revoke execute on function public.mascota_premio(text, text, text, boolean) from public;
grant execute on function public.mascota_premio(text, text, text, boolean) to anon, authenticated;
revoke execute on function public.mascota_premio_usar(text, text, text, text, text) from public;
grant execute on function public.mascota_premio_usar(text, text, text, text, text) to anon, authenticated;
