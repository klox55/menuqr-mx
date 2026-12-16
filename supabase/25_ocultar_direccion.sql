-- 25 · Ocultar la dirección de la tienda (de verdad, no solo en pantalla)
-- Si el dueño prende "Ocultar mi dirección a los clientes" (tiendas.preferencias.ocultar_direccion = true):
--   · menu_tienda ya no manda la zona, la dirección, el pin del mapa (ubicacion) ni el link de mapa de sus redes.
--     En su lugar manda tiene_ubicacion = true/false para que el menú sepa si hay envío por distancia.
--   · El costo de envío por distancia se calcula con envio_km: el cliente manda su ubicación y recibe los km,
--     sin conocer las coordenadas de la tienda.
--   · La tabla tiendas ya no se puede leer directo sin sesión (anon) en las columnas zona, direccion y ubicacion.
--     El menú, Mi sitio y la vista previa al compartir el link usan funciones que respetan el interruptor.
-- Se puede correr más de una vez. No cambia tablas.

-- Los datos públicos de la tienda que ve el menú
create or replace function public.tienda_publica(t public.tiendas) returns jsonb
language sql stable set search_path = public as $$
  select case when coalesce((t.preferencias->>'ocultar_direccion')::boolean, false)
    then (to_jsonb(t) - 'creado' - 'zona' - 'direccion' - 'ubicacion')
         || jsonb_build_object('redes', coalesce(to_jsonb(t)->'redes', '{}'::jsonb) - 'mapa',
                               'tiene_ubicacion', (to_jsonb(t)->'ubicacion') is not null and jsonb_typeof(to_jsonb(t)->'ubicacion') = 'object')
    else to_jsonb(t) - 'creado' end
$$;

create or replace function public.menu_tienda(p_slug text)
 returns json
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select json_build_object(
    'tienda', public.tienda_publica(t),
    'categorias', coalesce((
      select json_agg(json_build_object('id', c.id, 'nombre', c.nombre, 'platillos', coalesce((
        select json_agg(json_build_object('id', p.id, 'nombre', p.nombre, 'desc', p.descripcion, 'precio', p.precio,
               'oferta', case when p.precio_oferta is not null and p.precio_oferta < p.precio
                               and public.vigente(p.oferta_modo, p.oferta_desde, p.oferta_hasta, p.oferta_dias, t.zona_horaria)
                              then p.precio_oferta end,
               'oferta_hasta', case when p.oferta_modo = 'programada' then p.oferta_hasta end,
               'foto', p.foto, 'dibujo', p.dibujo, 'color', p.color, 'etiquetas', p.etiquetas,
               'grupos', coalesce((
                 select json_agg(json_build_object('id', g.id, 'nombre', g.nombre, 'min', g.minimo, 'max', g.maximo,
                        'opciones', coalesce((
                          select json_agg(json_build_object('id', o.id, 'nombre', o.nombre, 'precio', o.precio,
                                 'max', o.maximo, 'exclusiva', o.exclusiva) order by o.orden)
                          from public.opciones o where o.grupo_id = g.id and o.disponible), '[]'::json)) order by pg.orden)
                 from public.platillo_grupos pg join public.grupos_opciones g on g.id = pg.grupo_id
                 where pg.platillo_id = p.id), '[]'::json)
               ) order by p.orden, p.nombre->>'es')
        from public.platillos p where p.categoria_id = c.id and p.disponible), '[]'::json)) order by c.orden)
      from public.categorias c where c.tienda_id = t.id), '[]'::json),
    'paquetes', coalesce((
      select json_agg(json_build_object('id', k.id, 'nombre', k.nombre, 'desc', k.descripcion, 'precio', k.precio,
             'foto', k.foto, 'hasta', case when k.modo = 'programada' then k.hasta end, 'personalizable', k.personalizable,
             'items', (select json_agg(json_build_object('id', p.id, 'nombre', p.nombre, 'cantidad', i.cantidad,
                              'precio', p.precio, 'foto', p.foto) order by p.orden)
                       from public.paquete_items i join public.platillos p on p.id = i.platillo_id
                       where i.paquete_id = k.id)) order by k.orden)
      from public.paquetes k
      where k.tienda_id = t.id and public.vigente(k.modo, k.desde, k.hasta, k.dias, t.zona_horaria)
        and exists (select 1 from public.paquete_items i where i.paquete_id = k.id)
        and not exists (select 1 from public.paquete_items i join public.platillos p on p.id = i.platillo_id
                        where i.paquete_id = k.id and not p.disponible)), '[]'::json)
  )
  from public.tiendas t where t.slug = p_slug and t.activa;
$function$;

-- Km en línea recta entre la tienda y el pin del cliente (redondeado a 0.1 km, igual que el menú)
create or replace function public.envio_km(p_slug text, p_lat numeric, p_lng numeric) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare u jsonb; la numeric; lo numeric; a float8;
begin
  if p_lat is null or p_lng is null or abs(p_lat) > 90 or abs(p_lng) > 180 then return null; end if;
  select to_jsonb(t)->'ubicacion' into u from public.tiendas t where t.slug = p_slug and t.activa;
  if u is null or jsonb_typeof(u) <> 'object' then return null; end if;
  la := (u->>'lat')::numeric; lo := (u->>'lng')::numeric;
  if la is null or lo is null then return null; end if;
  a := sin(radians((p_lat - la)::float8) / 2) ^ 2 + cos(radians(la::float8)) * cos(radians(p_lat::float8)) * sin(radians((p_lng - lo)::float8) / 2) ^ 2;
  return round((6371 * 2 * atan2(sqrt(a), sqrt(1 - a)))::numeric, 1);
end $$;

revoke execute on function public.envio_km(text, numeric, numeric) from public;
grant execute on function public.envio_km(text, numeric, numeric) to anon, authenticated;
grant execute on function public.tienda_publica(public.tiendas) to anon, authenticated;

-- Nombre, frase, zona (si no está oculta) y logo para la vista previa al compartir el link (Netlify)
create or replace function public.tienda_vista_previa(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('nombre', t.nombre, 'lema', t.lema, 'tema', t.tema,
         'zona', case when coalesce((t.preferencias->>'ocultar_direccion')::boolean, false) then null else t.zona end)
  from public.tiendas t where t.slug = p_slug and t.activa
$$;
revoke execute on function public.tienda_vista_previa(text) from public;
grant execute on function public.tienda_vista_previa(text) to anon, authenticated;

-- Sin sesión (anon) ya no se leen zona, direccion ni ubicacion directo de la tabla: solo por las funciones de arriba.
-- Todas las demás columnas siguen igual. (Si se agrega una columna nueva que el público deba leer directo,
-- hay que darle "grant select (columna) on public.tiendas to anon".)
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'tiendas' and column_name not in ('zona', 'direccion', 'ubicacion');
  execute 'revoke select on public.tiendas from anon';
  execute format('grant select (%s) on public.tiendas to anon', cols);
end $$;
