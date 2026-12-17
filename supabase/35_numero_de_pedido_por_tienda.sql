-- 35: Cada tienda con su propio número de pedido (#1, #2, #3…)
--  Necesita la 16, 19, 24, 27, 28, 32 y 33. Se puede correr más de una vez.
--  * pedidos.numero: consecutivo por tienda. Los pedidos que ya existen se numeran por fecha, tienda por tienda.
--    Los nuevos lo reciben solos al guardarse (sin saltos ni repetidos aunque lleguen dos al mismo tiempo).
--  * El número interno (pedidos.id) y los links de seguimiento NO cambian.
--  * Todas las funciones que regresan pedidos ahora también regresan "numero" (panel, cocina, comanda, seguimiento,
--    repartidor, pantalla de pedidos listos, Mis pedidos). Se hace envolviendo cada función: la original queda como
--    <nombre>_sin_numero. OJO: si una migración futura vuelve a hacer "create or replace" de una de estas funciones,
--    debe incluir el número (o volver a envolverla).
--  * Buscar pedidos: "#12" o "12" busca por el número de la tienda.

-- ---------- 1) La columna y los pedidos de antes ----------
alter table public.pedidos add column if not exists numero int;

-- Solo cuentan los pedidos reales (los que tienen link de seguimiento); los registros de estadística no llevan número.
with base as (
  select tienda_id, coalesce(max(numero), 0) as ult from public.pedidos where numero is not null group by tienda_id
), nuevos as (
  select p.id, coalesce(b.ult, 0) + row_number() over (partition by p.tienda_id order by p.creado, p.id) as n
    from public.pedidos p left join base b on b.tienda_id = p.tienda_id
   where p.numero is null and p.codigo is not null
)
update public.pedidos p set numero = nuevos.n from nuevos where p.id = nuevos.id;

create unique index if not exists pedidos_tienda_numero_uq on public.pedidos (tienda_id, numero);

-- ---------- 2) Los pedidos nuevos reciben el siguiente número de su tienda ----------
create or replace function public.pedido_numero() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.codigo is null or new.numero is not null then return new; end if;
  -- Un candado por tienda: si llegan dos pedidos al mismo tiempo, uno espera al otro y no se repite el número
  perform pg_advisory_xact_lock(hashtextextended('pedido_numero:' || new.tienda_id::text, 0));
  select coalesce(max(numero), 0) + 1 into new.numero from public.pedidos where tienda_id = new.tienda_id;
  return new;
end $$;
drop trigger if exists pedido_numero on public.pedidos;
create trigger pedido_numero before insert or update of codigo on public.pedidos for each row execute function public.pedido_numero();

-- ---------- 3) Ayudantes: agregan "numero" a un pedido o a una lista de pedidos ----------
-- (volatile para que vean el pedido que se acaba de crear dentro de la misma llamada)
create or replace function public.con_numero(j jsonb) returns jsonb
language sql volatile set search_path = public as $$
  select case when jsonb_typeof(j) = 'object' and (j->>'id') ~ '^[0-9]{1,18}$'
              then j || jsonb_build_object('numero', (select p.numero from public.pedidos p where p.id = (j->>'id')::bigint))
              else j end
$$;
create or replace function public.con_numeros(a jsonb) returns jsonb
language sql volatile set search_path = public as $$
  select case when jsonb_typeof(a) = 'array'
              then coalesce((select jsonb_agg(public.con_numero(e) order by i) from jsonb_array_elements(a) with ordinality as x(e, i)), '[]'::jsonb)
              else a end
$$;
revoke execute on function public.con_numero(jsonb) from public, anon, authenticated;
revoke execute on function public.con_numeros(jsonb) from public, anon, authenticated;

-- ---------- 4) Las funciones que regresan pedidos ahora traen el número ----------
do $$ begin
  if to_regprocedure('public.tienda_pedido_sin_numero(bigint)') is null then alter function public.tienda_pedido(bigint) rename to tienda_pedido_sin_numero; end if;
end $$;
revoke execute on function public.tienda_pedido_sin_numero(bigint) from public, anon, authenticated;
create or replace function public.tienda_pedido(p_id bigint) returns json
language sql volatile security definer set search_path = public as $$
  select public.con_numero(public.tienda_pedido_sin_numero(p_id)::jsonb)::json
$$;
revoke execute on function public.tienda_pedido(bigint) from public;
grant execute on function public.tienda_pedido(bigint) to authenticated;

do $$ begin
  if to_regprocedure('public.pedido_ver_sin_numero(text)') is null then alter function public.pedido_ver(text) rename to pedido_ver_sin_numero; end if;
end $$;
revoke execute on function public.pedido_ver_sin_numero(text) from public, anon, authenticated;
create or replace function public.pedido_ver(p_codigo text) returns json
language sql volatile security definer set search_path = public as $$
  select public.con_numero(public.pedido_ver_sin_numero(p_codigo)::jsonb)::json
$$;
revoke execute on function public.pedido_ver(text) from public;
grant execute on function public.pedido_ver(text) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.entrega_ver_sin_numero(text, text)') is null then alter function public.entrega_ver(text, text) rename to entrega_ver_sin_numero; end if;
end $$;
revoke execute on function public.entrega_ver_sin_numero(text, text) from public, anon, authenticated;
create or replace function public.entrega_ver(p_codigo text, p_clave text) returns json
language sql stable security definer set search_path = public as $$
  select public.con_numero(public.entrega_ver_sin_numero(p_codigo, p_clave)::jsonb)::json
$$;
revoke execute on function public.entrega_ver(text, text) from public;
grant execute on function public.entrega_ver(text, text) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.registrar_pedido2_sin_numero(text, text, text, text, jsonb)') is null then alter function public.registrar_pedido2(text, text, text, text, jsonb) rename to registrar_pedido2_sin_numero; end if;
end $$;
revoke execute on function public.registrar_pedido2_sin_numero(text, text, text, text, jsonb) from public, anon, authenticated;
create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb) returns json
language sql volatile security definer set search_path = public as $$
  select public.con_numero(public.registrar_pedido2_sin_numero(p_slug, p_token, p_dispositivo, p_codigo, p_datos)::jsonb)::json
$$;
revoke execute on function public.registrar_pedido2(text, text, text, text, jsonb) from public;
grant execute on function public.registrar_pedido2(text, text, text, text, jsonb) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.tienda_pedido_manual_sin_numero(uuid, jsonb)') is null then alter function public.tienda_pedido_manual(uuid, jsonb) rename to tienda_pedido_manual_sin_numero; end if;
end $$;
revoke execute on function public.tienda_pedido_manual_sin_numero(uuid, jsonb) from public, anon, authenticated;
create or replace function public.tienda_pedido_manual(p_tienda uuid, p_datos jsonb) returns json
language sql volatile security definer set search_path = public as $$
  select public.con_numero(public.tienda_pedido_manual_sin_numero(p_tienda, p_datos)::jsonb)::json
$$;
revoke execute on function public.tienda_pedido_manual(uuid, jsonb) from public;
grant execute on function public.tienda_pedido_manual(uuid, jsonb) to authenticated;

do $$ begin
  if to_regprocedure('public.tienda_pedido_manual_cupon_sin_numero(uuid, jsonb)') is null then alter function public.tienda_pedido_manual_cupon(uuid, jsonb) rename to tienda_pedido_manual_cupon_sin_numero; end if;
end $$;
revoke execute on function public.tienda_pedido_manual_cupon_sin_numero(uuid, jsonb) from public, anon, authenticated;
create or replace function public.tienda_pedido_manual_cupon(p_tienda uuid, p_datos jsonb) returns json
language sql volatile security definer set search_path = public as $$
  select public.con_numero(public.tienda_pedido_manual_cupon_sin_numero(p_tienda, p_datos)::jsonb)::json
$$;
revoke execute on function public.tienda_pedido_manual_cupon(uuid, jsonb) from public;
grant execute on function public.tienda_pedido_manual_cupon(uuid, jsonb) to authenticated;

do $$ begin
  if to_regprocedure('public.tienda_cocina_sin_numero(uuid)') is null then alter function public.tienda_cocina(uuid) rename to tienda_cocina_sin_numero; end if;
end $$;
revoke execute on function public.tienda_cocina_sin_numero(uuid) from public, anon, authenticated;
create or replace function public.tienda_cocina(p_tienda uuid) returns json
language sql stable security definer set search_path = public as $$
  select public.con_numeros(public.tienda_cocina_sin_numero(p_tienda)::jsonb)::json
$$;
revoke execute on function public.tienda_cocina(uuid) from public;
grant execute on function public.tienda_cocina(uuid) to authenticated;

do $$ begin
  if to_regprocedure('public.cuenta_pedidos_sin_numero(text)') is null then alter function public.cuenta_pedidos(text) rename to cuenta_pedidos_sin_numero; end if;
end $$;
revoke execute on function public.cuenta_pedidos_sin_numero(text) from public, anon, authenticated;
create or replace function public.cuenta_pedidos(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select public.con_numeros(public.cuenta_pedidos_sin_numero(p_token)::jsonb)::json
$$;
revoke execute on function public.cuenta_pedidos(text) from public;
grant execute on function public.cuenta_pedidos(text) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.pedidos_estado_sin_numero(text[])') is null then alter function public.pedidos_estado(text[]) rename to pedidos_estado_sin_numero; end if;
end $$;
revoke execute on function public.pedidos_estado_sin_numero(text[]) from public, anon, authenticated;
create or replace function public.pedidos_estado(p_codigos text[]) returns json
language sql stable security definer set search_path = public as $$
  select public.con_numeros(public.pedidos_estado_sin_numero(p_codigos)::jsonb)::json
$$;
revoke execute on function public.pedidos_estado(text[]) from public;
grant execute on function public.pedidos_estado(text[]) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.tienda_movimientos_pedidos_sin_numero(uuid, timestamptz, timestamptz)') is null then alter function public.tienda_movimientos_pedidos(uuid, timestamptz, timestamptz) rename to tienda_movimientos_pedidos_sin_numero; end if;
end $$;
revoke execute on function public.tienda_movimientos_pedidos_sin_numero(uuid, timestamptz, timestamptz) from public, anon, authenticated;
create or replace function public.tienda_movimientos_pedidos(p_tienda uuid, p_desde timestamptz, p_hasta timestamptz default now()) returns json
language sql stable security definer set search_path = public as $$
  select public.con_numeros(public.tienda_movimientos_pedidos_sin_numero(p_tienda, p_desde, p_hasta)::jsonb)::json
$$;
revoke execute on function public.tienda_movimientos_pedidos(uuid, timestamptz, timestamptz) from public;
grant execute on function public.tienda_movimientos_pedidos(uuid, timestamptz, timestamptz) to authenticated;

do $$ begin
  if to_regprocedure('public.pedidos_tablero_sin_numero(text)') is null then alter function public.pedidos_tablero(text) rename to pedidos_tablero_sin_numero; end if;
end $$;
revoke execute on function public.pedidos_tablero_sin_numero(text) from public, anon, authenticated;
create or replace function public.pedidos_tablero(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select (select case when r ? 'pedidos' then jsonb_set(r, '{pedidos}', public.con_numeros(r->'pedidos')) else r end from (select public.pedidos_tablero_sin_numero(p_slug)::jsonb as r) x)::json
$$;
revoke execute on function public.pedidos_tablero(text) from public;
grant execute on function public.pedidos_tablero(text) to anon, authenticated;

do $$ begin
  if to_regprocedure('public.tienda_pedidos_sin_numero(uuid, text, int)') is null then alter function public.tienda_pedidos(uuid, text, int) rename to tienda_pedidos_sin_numero; end if;
end $$;
revoke execute on function public.tienda_pedidos_sin_numero(uuid, text, int) from public, anon, authenticated;
create or replace function public.tienda_pedidos(p_tienda uuid, p_filtro text default 'pendientes', p_limite int default 100) returns json
language sql stable security definer set search_path = public as $$
  select (select case when r ? 'lista' then jsonb_set(r, '{lista}', public.con_numeros(r->'lista')) else r end from (select public.tienda_pedidos_sin_numero(p_tienda, p_filtro, p_limite)::jsonb as r) x)::json
$$;
revoke execute on function public.tienda_pedidos(uuid, text, int) from public;
grant execute on function public.tienda_pedidos(uuid, text, int) to authenticated;

-- Opiniones: cada encuesta trae el número del pedido de la tienda (pedido_numero)
do $$ begin
  if to_regprocedure('public.tienda_opiniones_sin_numero(uuid, integer)') is null then alter function public.tienda_opiniones(uuid, integer) rename to tienda_opiniones_sin_numero; end if;
end $$;
revoke execute on function public.tienda_opiniones_sin_numero(uuid, integer) from public, anon, authenticated;
create or replace function public.tienda_opiniones(p_tienda uuid, p_dias integer default 90) returns json
language sql stable security definer set search_path = public as $$
  select (case when jsonb_typeof(r->'encuestas') = 'array' then jsonb_set(r, '{encuestas}', coalesce((
      select jsonb_agg(e || jsonb_build_object('pedido_numero', (select p.numero from public.pedidos p where p.id = (e->>'pedido_id')::bigint)) order by i)
        from jsonb_array_elements(r->'encuestas') with ordinality as x(e, i)), '[]'::jsonb)) else r end)::json
    from (select public.tienda_opiniones_sin_numero(p_tienda, p_dias)::jsonb as r) y
$$;
revoke execute on function public.tienda_opiniones(uuid, integer) from public, anon;
grant execute on function public.tienda_opiniones(uuid, integer) to authenticated;

-- ---------- 5) Buscar pedidos: por número de la tienda ----------
create or replace function public.tienda_pedidos_buscar(
  p_tienda uuid, p_desde date default null, p_hasta date default null, p_texto text default null,
  p_estado text default null, p_modo text default null, p_pago text default null,
  p_limite int default 100, p_offset int default 0) returns json
language plpgsql stable security definer set search_path = public as $$
declare tz text; d1 timestamptz; d2 timestamptz; q text := nullif(btrim(coalesce(p_texto, '')), ''); num bigint; dig text;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select coalesce(zona_horaria, 'America/Mexico_City') into tz from public.tiendas where id = p_tienda;
  d1 := case when p_desde is not null then p_desde::timestamp at time zone tz end;
  d2 := case when p_hasta is not null then (p_hasta + 1)::timestamp at time zone tz end;
  if q ~ '^#?[0-9]{1,9}$' then num := ltrim(q, '#')::bigint; end if;
  dig := nullif(regexp_replace(coalesce(q, ''), '\D', '', 'g'), '');
  return (
    with f as (
      select p.* from public.pedidos p
       where p.tienda_id = p_tienda
         and (d1 is null or p.creado >= d1) and (d2 is null or p.creado < d2)
         and (p_modo is null or p.modo = p_modo)
         and (p_pago is null or (p_pago = 'sin' and p.pago_metodo is null) or p.pago_metodo = p_pago)
         and (p_estado is null or (p_estado = 'activos' and p.estado not in ('entregado','cancelado')) or p.estado = p_estado)
         and (q is null or p.numero = num
              or p.cliente_nombre ilike '%' || q || '%'
              or (dig is not null and length(dig) >= 3 and p.cliente_tel like '%' || dig || '%')
              or p.direccion ilike '%' || q || '%' or p.colonia ilike '%' || q || '%'
              or exists (select 1 from jsonb_array_elements(coalesce(p.detalle, '[]'::jsonb)) i where i->>'nombre' ilike '%' || q || '%'))
    )
    select json_build_object(
      'total', (select count(*) from f),
      'suma', (select coalesce(sum(total), 0) from f where estado <> 'cancelado'),
      'lista', coalesce((select json_agg(x order by x.creado desc) from (
        select f.id, f.numero, f.codigo, f.estado, f.creado, f.modo, f.total, f.envio, f.piezas, f.mesa, f.cliente_nombre, f.cliente_tel,
               f.colonia, f.direccion, f.pago, f.pago_metodo, f.pago_estado, coalesce(f.detalle, '[]'::jsonb) as items
          from f order by f.creado desc
         limit greatest(1, least(coalesce(p_limite, 100), 1000)) offset greatest(0, coalesce(p_offset, 0))) x), '[]'::json))
  );
end $$;
revoke execute on function public.tienda_pedidos_buscar(uuid, date, date, text, text, text, text, int, int) from public, anon;
grant execute on function public.tienda_pedidos_buscar(uuid, date, date, text, text, text, text, int, int) to authenticated;

notify pgrst, 'reload schema';
