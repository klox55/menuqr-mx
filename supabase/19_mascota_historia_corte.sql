-- =====================================================================
-- 19 · Mascota de la tienda, "Nuestra historia", "¿De qué está hecho?"
--      y buscador + corte de ventas en Pedidos.
--
--  * tiendas.mascota: tipo (cafe, hamburguesa, pizza, taco, generico,
--    propia), nombre, color, accesorio, saludos, frases, jugueteo, sonido…
--  * tiendas.historia: título, resumen, año, portada, fotos, bloques de la
--    página completa y hechos (capas de cada producto).
--    Las dos salen solas en menu_tienda (to_jsonb(t)).
--  * Las tiendas que ya existen empiezan con la mascota y "¿De qué está
--    hecho?" apagadas (preferencias.off): el dueño las prende cuando quiera.
--    Las tiendas nuevas las traen prendidas y las configuran al registrarse.
--  * mascota_populares: los productos más pedidos (para que la mascota
--    recomiende). Solo regresa ids de productos, nada del cliente.
--  * tienda_pedidos_buscar y tienda_corte: buscador de pedidos anteriores
--    y corte de ventas por día o periodo (para dueños y cajeros).
-- Se puede correr más de una vez.
-- =====================================================================

-- ---------- 1) Columnas ----------
do $$
declare nuevas boolean := not exists (select 1 from information_schema.columns
                                       where table_schema = 'public' and table_name = 'tiendas' and column_name = 'mascota');
begin
  alter table public.tiendas add column if not exists mascota jsonb not null default '{}'::jsonb;
  alter table public.tiendas add column if not exists historia jsonb not null default '{}'::jsonb;
  if nuevas then
    -- Las tiendas que ya existen: apagadas hasta que el dueño las prenda en su panel
    update public.tiendas
       set preferencias = jsonb_set(coalesce(preferencias, '{}'::jsonb), '{off}',
             (select coalesce(jsonb_agg(distinct x), '[]'::jsonb)
                from jsonb_array_elements_text(coalesce(preferencias -> 'off', '[]'::jsonb) || '["mascota","hechos"]'::jsonb) x));
  end if;
end $$;

do $$ begin
  alter table public.tiendas add constraint tiendas_mascota_chk
    check (jsonb_typeof(mascota) = 'object' and pg_column_size(mascota) < 20000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_historia_chk
    check (jsonb_typeof(historia) = 'object' and pg_column_size(historia) < 200000);
exception when duplicate_object then null; end $$;

-- ---------- 2) Lo más pedido (para las recomendaciones de la mascota) ----------
create or replace function public.mascota_populares(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(pid order by n desc), '[]'::json) from (
    select i->>'pid' as pid, sum(coalesce((i->>'cant')::int, 1)) as n
      from public.tiendas t
      join public.pedidos p on p.tienda_id = t.id
      cross join lateral jsonb_array_elements(coalesce(p.detalle, '[]'::jsonb)) i
     where t.slug = p_slug and t.activa and public.tienda_fun(t, 'mascota')
       and p.creado > now() - interval '30 days' and p.estado <> 'cancelado'
       and i->>'pid' is not null
     group by 1 order by 2 desc limit 5) x
$$;

-- ---------- 3) Buscar pedidos anteriores ----------
-- p_texto busca en: número (#123), nombre, teléfono, dirección y productos.
-- p_estado: null = todos, 'activos' = sin entregar ni cancelar, o un estado.
-- p_pago: efectivo, transferencia, link, tarjeta o 'sin' (sin forma de pago, p. ej. mesa).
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
  if q ~ '^#?[0-9]{1,12}$' then num := ltrim(q, '#')::bigint; end if;
  dig := nullif(regexp_replace(coalesce(q, ''), '\D', '', 'g'), '');
  return (
    with f as (
      select p.* from public.pedidos p
       where p.tienda_id = p_tienda
         and (d1 is null or p.creado >= d1) and (d2 is null or p.creado < d2)
         and (p_modo is null or p.modo = p_modo)
         and (p_pago is null or (p_pago = 'sin' and p.pago_metodo is null) or p.pago_metodo = p_pago)
         and (p_estado is null or (p_estado = 'activos' and p.estado not in ('entregado','cancelado')) or p.estado = p_estado)
         and (q is null or p.id = num
              or p.cliente_nombre ilike '%' || q || '%'
              or (dig is not null and length(dig) >= 3 and p.cliente_tel like '%' || dig || '%')
              or p.direccion ilike '%' || q || '%' or p.colonia ilike '%' || q || '%'
              or exists (select 1 from jsonb_array_elements(coalesce(p.detalle, '[]'::jsonb)) i where i->>'nombre' ilike '%' || q || '%'))
    )
    select json_build_object(
      'total', (select count(*) from f),
      'suma', (select coalesce(sum(total), 0) from f where estado <> 'cancelado'),
      'lista', coalesce((select json_agg(x order by x.creado desc) from (
        select f.id, f.codigo, f.estado, f.creado, f.modo, f.total, f.envio, f.piezas, f.mesa, f.cliente_nombre, f.cliente_tel,
               f.colonia, f.direccion, f.pago, f.pago_metodo, f.pago_estado, coalesce(f.detalle, '[]'::jsonb) as items
          from f order by f.creado desc
         limit greatest(1, least(coalesce(p_limite, 100), 1000)) offset greatest(0, coalesce(p_offset, 0))) x), '[]'::json))
  );
end $$;

-- ---------- 4) Corte de ventas ----------
-- Resumen de un día o periodo, comparado con el periodo anterior del mismo largo.
-- p_solo_entregados: true = solo cuenta lo entregado; false = todo menos lo cancelado.
create or replace function public.tienda_corte(p_tienda uuid, p_desde date, p_hasta date, p_solo_entregados boolean default false) returns json
language plpgsql stable security definer set search_path = public as $$
declare tz text; d1 timestamptz; d2 timestamptz; a1 timestamptz; dias int;
begin
  if not public.puede(p_tienda, 'corte') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 400 then raise exception 'fechas' using errcode = 'P0001'; end if;
  select coalesce(zona_horaria, 'America/Mexico_City') into tz from public.tiendas where id = p_tienda;
  dias := p_hasta - p_desde + 1;
  d1 := p_desde::timestamp at time zone tz; d2 := (p_hasta + 1)::timestamp at time zone tz;
  a1 := (p_desde - dias)::timestamp at time zone tz;
  return (
    with todos as (
      select p.* from public.pedidos p where p.tienda_id = p_tienda and p.creado >= d1 and p.creado < d2
    ), v as (
      select * from todos where estado <> 'cancelado' and (not p_solo_entregados or estado = 'entregado')
    ), ant as (
      select * from public.pedidos p where p.tienda_id = p_tienda and p.creado >= a1 and p.creado < d1
        and p.estado <> 'cancelado' and (not p_solo_entregados or p.estado = 'entregado')
    ), it as (
      select i->>'nombre' as nombre, coalesce((i->>'cant')::int, 1) as cant, coalesce((i->>'precio')::numeric, 0) * coalesce((i->>'cant')::int, 1) as monto
        from v cross join lateral jsonb_array_elements(coalesce(v.detalle, '[]'::jsonb)) i
    )
    select json_build_object(
      'desde', p_desde, 'hasta', p_hasta, 'dias', dias, 'zona', tz, 'solo_entregados', p_solo_entregados,
      'pedidos', (select count(*) from v),
      'ventas', (select coalesce(sum(total), 0) from v),
      'envios', (select coalesce(sum(envio), 0) from v),
      'piezas', (select coalesce(sum(piezas), 0) from v),
      'ticket', (select coalesce(round(avg(total), 2), 0) from v where total is not null),
      'entregados', (select json_build_object('n', count(*), 'monto', coalesce(sum(total), 0)) from todos where estado = 'entregado'),
      'en_proceso', (select json_build_object('n', count(*), 'monto', coalesce(sum(total), 0)) from todos where estado not in ('entregado','cancelado')),
      'cancelados', (select json_build_object('n', count(*), 'monto', coalesce(sum(total), 0)) from todos where estado = 'cancelado'),
      'clientes', (select count(distinct coalesce(cuenta_id::text, nullif(cliente_tel, ''), dispositivo)) from v),
      'anterior', (select json_build_object('pedidos', count(*), 'ventas', coalesce(sum(total), 0)) from ant),
      'por_pago', coalesce((select json_agg(x order by x.monto desc) from (
          select coalesce(pago_metodo, case when modo = 'mesa' then 'mesa' else 'otro' end) as metodo, count(*) as pedidos, coalesce(sum(total), 0) as monto
            from v group by 1) x), '[]'::json),
      'por_modo', coalesce((select json_agg(x order by x.monto desc) from (
          select modo, count(*) as pedidos, coalesce(sum(total), 0) as monto from v group by 1) x), '[]'::json),
      'por_hora', coalesce((select json_agg(x order by x.h) from (
          select extract(hour from creado at time zone tz)::int as h, count(*) as pedidos, coalesce(sum(total), 0) as monto from v group by 1) x), '[]'::json),
      'por_dia', coalesce((select json_agg(x order by x.dia) from (
          select (creado at time zone tz)::date as dia, count(*) as pedidos, coalesce(sum(total), 0) as monto from v group by 1) x), '[]'::json),
      'productos', coalesce((select json_agg(x order by x.cant desc, x.monto desc) from (
          select nombre, sum(cant) as cant, sum(monto) as monto from it group by 1 order by 2 desc, 3 desc limit 25) x), '[]'::json)
    )
  );
end $$;

-- ---------- 5) Permisos ----------
revoke execute on function public.mascota_populares(text) from public;
grant execute on function public.mascota_populares(text) to anon, authenticated;
revoke execute on function public.tienda_pedidos_buscar(uuid, date, date, text, text, text, text, int, int) from public, anon;
grant execute on function public.tienda_pedidos_buscar(uuid, date, date, text, text, text, text, int, int) to authenticated;
revoke execute on function public.tienda_corte(uuid, date, date, boolean) from public, anon;
grant execute on function public.tienda_corte(uuid, date, date, boolean) to authenticated;

notify pgrst, 'reload schema';
