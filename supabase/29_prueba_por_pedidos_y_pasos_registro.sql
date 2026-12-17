-- 29: Periodo gratis por pedidos y pasos del registro
--  Necesita la 17 (planes), la 20 (ajustes.cobro) y la 26 (visitas_unete). Se puede correr más de una vez.
--
--  * Periodo gratis "hasta N pedidos o D días, lo que pase primero" (por defecto 50 pedidos o 90 días).
--    Queda APAGADO hasta que el súper admin lo prenda en el súper panel (Cobranza).
--    - ajustes.prueba_pedidos: {on, pedidos, dias}.
--    - Con la regla prendida, cada tienda nueva arranca con prueba_hasta = hoy + D días.
--    - Cuando una de esas tiendas llega a N pedidos, su prueba termina en ese momento (prueba_hasta = ahora, fin_por = "pedidos").
--      Solo cuentan los pedidos guardados con código (los que se ven en el panel), cancelados no.
--    - Solo aplica a las tiendas creadas con la regla prendida (su plan trae prueba_pedidos). Las que ya existían
--      siguen con su fecha. Si el súper admin cambia el plan a mano en el súper panel, ya no hay límite de pedidos.
--    - Igual que todo lo de planes, solo se nota si la campaña de venta (ajustes.cobro) está prendida.
--  * tienda_prueba(tienda): cuántos pedidos y cuánto ha vendido la tienda en su prueba, para el aviso del panel.
--  * Registro: visitas_unete acepta los pasos del asistente para ver en qué paso se van las personas:
--      negocio (vio el formulario de su negocio), estilo, productos, opciones, pedidos, funciones, historia, listo.
--    super_visitas_unete regresa además "pasos": cuántas personas llegaron a cada paso.

-- ---------- 1) Ajuste de la plataforma ----------
alter table public.ajustes add column if not exists prueba_pedidos jsonb not null
  default jsonb_build_object('on', false, 'pedidos', 50, 'dias', 90);
do $$ begin
  alter table public.ajustes add constraint ajustes_prueba_pedidos_chk check (jsonb_typeof(prueba_pedidos) = 'object');
exception when duplicate_object then null; end $$;

create or replace function public.plataforma_prueba() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'on', coalesce((a.prueba_pedidos->>'on')::boolean, false),
    'pedidos', coalesce((a.prueba_pedidos->>'pedidos')::int, 50),
    'dias', coalesce((a.prueba_pedidos->>'dias')::int, 90))
    from (select (select prueba_pedidos from public.ajustes limit 1) as prueba_pedidos) a
$$;

create or replace function public.super_prueba(p_on boolean, p_pedidos int default 50, p_dias int default 90) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not coalesce(public.es_super(), false) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_pedidos is null or p_pedidos < 1 or p_pedidos > 100000 then raise exception 'pedidos_invalido' using errcode = 'P0001'; end if;
  if p_dias is null or p_dias < 1 or p_dias > 3650 then raise exception 'dias_invalido' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.ajustes) then insert into public.ajustes default values; end if;
  update public.ajustes set prueba_pedidos = jsonb_build_object('on', coalesce(p_on, false), 'pedidos', p_pedidos, 'dias', p_dias), actualizado = now();
  return public.plataforma_prueba();
end $$;

-- ---------- 2) Tiendas nuevas: prueba de D días ----------
create or replace function public.prueba_tienda_nueva() returns trigger
language plpgsql security definer set search_path = public as $$
declare c json := public.plataforma_prueba();
begin
  if (c->>'on')::boolean and coalesce(new.plan->>'tipo', 'prueba') = 'prueba' then
    new.plan := coalesce(new.plan, '{}'::jsonb) || jsonb_build_object('tipo', 'prueba',
      'prueba_hasta', now() + make_interval(days => (c->>'dias')::int), 'prueba_pedidos', (c->>'pedidos')::int);
  end if;
  return new;
end $$;
drop trigger if exists prueba_tienda_nueva on public.tiendas;
create trigger prueba_tienda_nueva before insert on public.tiendas for each row execute function public.prueba_tienda_nueva();

-- proteger_funciones (migración 17) deja que el sistema termine la prueba cuando llega al límite de pedidos
create or replace function public.proteger_funciones() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not coalesce(public.es_super(), false) then
    if new.funciones is distinct from old.funciones then new.funciones := old.funciones; end if;
    if new.plan is distinct from old.plan and coalesce(current_setting('menuqr.plan', true), '') <> 'si' then new.plan := old.plan; end if;
  end if;
  return new;
end $$;

-- Pedidos que cuentan para la prueba
create or replace function public.pedidos_prueba(p_tienda uuid, p_tope int default null) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from (select 1 from public.pedidos
    where tienda_id = p_tienda and codigo is not null and coalesce(estado, '') <> 'cancelado'
    limit coalesce(p_tope, 1000000)) x
$$;

-- ---------- 3) Al llegar a N pedidos termina la prueba ----------
create or replace function public.prueba_fin_pedidos() returns trigger
language plpgsql security definer set search_path = public as $$
declare c json; pl jsonb; tope int;
begin
  if new.codigo is null then return null; end if;
  c := public.plataforma_prueba();
  if not coalesce((c->>'on')::boolean, false) then return null; end if;
  select plan into pl from public.tiendas where id = new.tienda_id;
  if pl is null or coalesce(pl->>'tipo', 'prueba') <> 'prueba' or pl ? 'fin_por' then return null; end if;
  if (pl->>'prueba_hasta') is not null and (pl->>'prueba_hasta')::timestamptz <= now() then return null; end if;
  tope := (pl->>'prueba_pedidos')::int;
  if tope is null then return null; end if;
  if public.pedidos_prueba(new.tienda_id, tope) < tope then return null; end if;
  perform set_config('menuqr.plan', 'si', true);
  update public.tiendas set plan = plan || jsonb_build_object('prueba_hasta', now(), 'fin_por', 'pedidos') where id = new.tienda_id;
  perform set_config('menuqr.plan', '', true);
  return null;
end $$;
drop trigger if exists prueba_fin_pedidos on public.pedidos;
create trigger prueba_fin_pedidos after insert on public.pedidos for each row execute function public.prueba_fin_pedidos();

-- ---------- 4) Para el aviso del panel ----------
create or replace function public.tienda_prueba(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare c json := public.plataforma_prueba(); t public.tiendas;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into t from public.tiendas where id = p_tienda;
  return json_build_object('on', (c->>'on')::boolean,
    'aplica', coalesce(t.plan->>'tipo', 'prueba') = 'prueba' and (t.plan->>'prueba_pedidos') is not null,
    'limite', (t.plan->>'prueba_pedidos')::int, 'dias', (c->>'dias')::int, 'prueba_hasta', t.plan->>'prueba_hasta',
    'pedidos', public.pedidos_prueba(p_tienda),
    'ventas', coalesce((select sum(total) from public.pedidos where tienda_id = p_tienda and codigo is not null and coalesce(estado, '') <> 'cancelado'), 0),
    'fin_por', t.plan->>'fin_por');
end $$;

-- ---------- 5) Pasos del registro ----------
do $$ begin
  alter table public.visitas_unete drop constraint if exists visitas_unete_paso_check;
  alter table public.visitas_unete add constraint visitas_unete_paso_check check (paso in
    ('visita', 'registro', 'cuenta', 'negocio', 'tienda', 'estilo', 'productos', 'opciones', 'pedidos', 'funciones', 'historia', 'listo'));
exception when duplicate_object then null; end $$;

create or replace function public.registrar_visita_unete(p_visitante text, p_paso text, p_ref text default null,
                                                         p_referente text default null, p_dispositivo text default null,
                                                         p_tienda uuid default null) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_ref text := nullif(left(trim(both '-' from regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9_.]+', '-', 'g')), 40), '');
  v_rte text := nullif(left(substring(lower(coalesce(p_referente, '')) from '^(?:[a-z]+://)?(?:www\.)?([a-z0-9.-]+)'), 80), '');
  v_tienda uuid := null;
begin
  if p_visitante is null or p_visitante !~ '^[A-Za-z0-9-]{8,40}$' then return false; end if;
  if p_paso is null or p_paso not in ('visita', 'registro', 'cuenta', 'negocio', 'tienda', 'estilo', 'productos', 'opciones',
                                      'pedidos', 'funciones', 'historia', 'listo') then return false; end if;
  if (select count(*) from public.visitas_unete where creado > now() - interval '1 hour') > 5000 then return false; end if;
  if p_paso = 'tienda' then
    select t.id into v_tienda from public.tiendas t join public.miembros m on m.tienda_id = t.id
     where t.id = p_tienda and m.user_id = auth.uid() and m.rol = 'dueno' and t.creado > now() - interval '1 day';
    if v_tienda is null or exists (select 1 from public.visitas_unete where tienda_id = v_tienda) then return false; end if;
  elsif exists (select 1 from public.visitas_unete
                 where visitante = p_visitante and paso = p_paso and creado > now() - interval '30 minutes') then
    return false;
  end if;
  insert into public.visitas_unete (visitante, paso, ref, referente, dispositivo, tienda_id)
  values (p_visitante, p_paso, v_ref, v_rte, case when p_dispositivo in ('cel', 'compu') then p_dispositivo end, v_tienda);
  return true;
end $$;

-- Lo de la 26 más "pasos": personas que llegaron a cada paso (de quienes abrieron el registro en el periodo)
do $$ begin
  if to_regprocedure('public.super_visitas_unete_base(integer)') is null then
    alter function public.super_visitas_unete(int) rename to super_visitas_unete_base;
  end if;
end $$;
create or replace function public.super_visitas_unete(p_dias int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  n int := greatest(1, least(coalesce(p_dias, 30), 3650));
  base jsonb;
begin
  if not coalesce(public.es_super(), false) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  base := public.super_visitas_unete_base(n)::jsonb;
  return (base || jsonb_build_object('pasos', (
    select coalesce(jsonb_object_agg(paso, personas), '{}'::jsonb) from (
      select paso, count(distinct visitante) as personas from public.visitas_unete
       where creado >= now() - make_interval(days => n) group by paso) x)))::json;
end $$;

-- ---------- 6) Permisos ----------
revoke execute on function public.plataforma_prueba() from public;
grant execute on function public.plataforma_prueba() to anon, authenticated;
revoke execute on function public.super_prueba(boolean, int, int) from public, anon;
grant execute on function public.super_prueba(boolean, int, int) to authenticated;
revoke execute on function public.tienda_prueba(uuid) from public, anon;
grant execute on function public.tienda_prueba(uuid) to authenticated;
revoke execute on function public.pedidos_prueba(uuid, int) from public, anon, authenticated;
revoke execute on function public.super_visitas_unete_base(int) from public, anon, authenticated;
revoke execute on function public.super_visitas_unete(int) from public, anon;
grant execute on function public.super_visitas_unete(int) to authenticated;

notify pgrst, 'reload schema';
