-- =====================================================================
-- 14) QR por mesa, ubicación en el mapa y buzón de comentarios
--
--  * tiendas.mesas: cuántas mesas tiene la tienda (un QR por mesa).
--  * tiendas.ubicacion: punto exacto de la tienda en el mapa {"lat":..,"lng":..}.
--  * comentarios: las tiendas reportan problemas, piden mejoras o contactan
--    al equipo desde su panel; el súper admin los ve todos.
--  * estadisticas(): agrega "mesas" (escaneos, pedidos y venta por mesa).
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- 1) Mesas y ubicación de la tienda (menu_tienda ya devuelve todas las columnas)
alter table public.tiendas add column if not exists mesas integer not null default 0;
alter table public.tiendas drop constraint if exists tiendas_mesas_chk;
alter table public.tiendas add constraint tiendas_mesas_chk check (mesas between 0 and 200);

alter table public.tiendas add column if not exists ubicacion jsonb;
alter table public.tiendas drop constraint if exists tiendas_ubicacion_chk;
alter table public.tiendas add constraint tiendas_ubicacion_chk check (
  ubicacion is null or (jsonb_typeof(ubicacion) = 'object'
    and jsonb_typeof(ubicacion->'lat') = 'number' and jsonb_typeof(ubicacion->'lng') = 'number'
    and (ubicacion->>'lat')::numeric between -90 and 90 and (ubicacion->>'lng')::numeric between -180 and 180
    and pg_column_size(ubicacion) < 300));

-- 2) Buzón: comentarios de las tiendas para el equipo
create table if not exists public.comentarios (
  id bigint generated always as identity primary key,
  tienda_id uuid references public.tiendas(id) on delete set null,
  tienda_nombre text,
  user_id uuid references auth.users(id) on delete set null,
  correo text,
  tipo text not null check (tipo in ('problema','mejora','contacto')),
  texto text not null check (char_length(texto) between 3 and 2000),
  pagina text check (char_length(pagina) <= 200),
  estado text not null default 'nuevo' check (estado in ('nuevo','visto','resuelto')),
  respuesta text check (char_length(respuesta) <= 2000),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists comentarios_creado_idx on public.comentarios (creado desc);
alter table public.comentarios enable row level security;
revoke all on table public.comentarios from anon, authenticated;
grant select on table public.comentarios to authenticated;
drop policy if exists "dueno ve sus comentarios" on public.comentarios;
create policy "dueno ve sus comentarios" on public.comentarios for select to authenticated
  using (user_id = auth.uid() or public.es_super());

-- Enviar un comentario (solo dueños o personal de esa tienda; máximo 20 al día por persona)
create or replace function public.enviar_comentario(p_tienda uuid, p_tipo text, p_texto text, p_pagina text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_nombre text;
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if p_tienda is not null and not (public.es_miembro(p_tienda) or public.es_super()) then
    raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_tipo not in ('problema','mejora','contacto') then raise exception 'tipo_invalido' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_texto, ''))) < 3 then raise exception 'texto_corto' using errcode = 'P0001'; end if;
  if (select count(*) from public.comentarios where user_id = auth.uid() and creado > now() - interval '1 day') >= 20 then
    raise exception 'demasiados' using errcode = 'P0001'; end if;
  select nombre into v_nombre from public.tiendas where id = p_tienda;
  insert into public.comentarios (tienda_id, tienda_nombre, user_id, correo, tipo, texto, pagina)
  values (p_tienda, v_nombre, auth.uid(), (select email from auth.users where id = auth.uid()),
          p_tipo, left(btrim(p_texto), 2000), left(p_pagina, 200))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.enviar_comentario(uuid, text, text, text) from public, anon;
grant execute on function public.enviar_comentario(uuid, text, text, text) to authenticated;

-- Súper admin: ver todos los comentarios con el WhatsApp de la tienda
create or replace function public.super_comentarios() returns json
language sql stable security definer set search_path = public as $$
  select case when not public.es_super() then null else coalesce((
    select json_agg(json_build_object('id', c.id, 'tienda_id', c.tienda_id,
             'tienda', coalesce(t.nombre, c.tienda_nombre), 'slug', t.slug, 'whatsapp', t.whatsapp,
             'correo', c.correo, 'tipo', c.tipo, 'texto', c.texto, 'pagina', c.pagina, 'estado', c.estado,
             'respuesta', c.respuesta, 'creado', c.creado, 'actualizado', c.actualizado) order by c.creado desc)
    from public.comentarios c left join public.tiendas t on t.id = c.tienda_id), '[]'::json) end;
$$;
revoke execute on function public.super_comentarios() from public, anon;
grant execute on function public.super_comentarios() to authenticated;

-- Súper admin: cambiar estado y dejar una respuesta (el dueño la ve en su panel)
create or replace function public.super_comentario(p_id bigint, p_estado text, p_respuesta text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.es_super() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_estado not in ('nuevo','visto','resuelto') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.comentarios set estado = p_estado,
         respuesta = case when p_respuesta is null then respuesta else nullif(left(btrim(p_respuesta), 2000), '') end,
         actualizado = now()
   where id = p_id;
end $$;
revoke execute on function public.super_comentario(bigint, text, text) from public, anon;
grant execute on function public.super_comentario(bigint, text, text) to authenticated;

-- 3) Estadísticas: se agrega "mesas" (sale de eventos con meta.mesa)
create or replace function public.estadisticas(p_tienda uuid, p_dias integer default 30)
returns json language sql stable security definer set search_path to 'public' as $function$
  with t as (select id, zona_horaria from public.tiendas where id = p_tienda and public.es_miembro(p_tienda)),
  e as (select ev.*, (ev.creado at time zone t.zona_horaria) as local from public.eventos ev join t on t.id = ev.tienda_id
        where ev.creado > now() - make_interval(days => greatest(1, least(p_dias, 365)))),
  ped as (select * from e where tipo = 'pedido')
  select case when not exists (select 1 from t) then null else json_build_object(
    'visitas', (select count(*) from e where tipo = 'visita'),
    'sesiones', (select count(distinct sesion) from e where tipo = 'visita'),
    'pedidos', (select count(*) from ped),
    'venta', (select coalesce(sum(valor), 0) from ped),
    'ticket', (select coalesce(round(avg(valor), 2), 0) from ped),
    'sesiones_con_pedido', (select count(distinct sesion) from ped),
    'registros', (select count(*) from public.clientes c where c.tienda_id = p_tienda and c.creado > now() - make_interval(days => p_dias)),
    'por_dia', coalesce((select json_agg(x order by x.dia) from (
        select local::date as dia, count(*) filter (where tipo = 'visita') as visitas, count(*) filter (where tipo = 'pedido') as pedidos
        from e group by 1) x), '[]'),
    'por_hora', coalesce((select json_agg(x order by x.hora) from (
        select extract(hour from local)::int as hora, count(*) filter (where tipo = 'visita') as visitas, count(*) filter (where tipo = 'pedido') as pedidos
        from e group by 1) x), '[]'),
    'top_productos', coalesce((select json_agg(x) from (
        select p.nombre->>'es' as nombre, sum(coalesce(e.valor, 1))::int as veces
        from e join public.platillos p on p.id = e.ref where e.tipo = 'agregar' group by 1 order by 2 desc limit 10) x), '[]'),
    'top_fotos', coalesce((select json_agg(x) from (
        select p.nombre->>'es' as nombre, count(*)::int as veces
        from e join public.platillos p on p.id = e.ref where e.tipo = 'foto' group by 1 order by 2 desc limit 5) x), '[]'),
    'paquetes', coalesce((select json_agg(x) from (
        select k.nombre->>'es' as nombre, sum(coalesce(e.valor, 1))::int as veces, k.precio
        from e join public.paquetes k on k.id = e.ref where e.tipo = 'agregar_paquete' group by 1, 3 order by 2 desc) x), '[]'),
    'modos', coalesce((select json_object_agg(m, n) from (select coalesce(meta->>'modo', 'otro') m, count(*) n from ped group by 1) x), '{}'),
    'mesas', coalesce((select json_agg(x order by x.mesa) from (
        select (meta->>'mesa')::int as mesa,
               count(*) filter (where tipo = 'visita')::int as escaneos,
               count(*) filter (where tipo = 'pedido')::int as pedidos,
               coalesce(sum(valor) filter (where tipo = 'pedido'), 0) as venta,
               max(creado) filter (where tipo = 'pedido') as ultimo_pedido
        from e where meta->>'mesa' ~ '^[0-9]{1,3}$' group by 1) x), '[]')
  ) end;
$function$;
revoke execute on function public.estadisticas(uuid, integer) from public, anon;
grant execute on function public.estadisticas(uuid, integer) to authenticated;
