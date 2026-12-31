-- 38: Presentaciones: un producto con varios tamaños, cada uno con su precio completo
--  Se puede correr más de una vez. Solo agrega una columna opcional; ningún producto cambia hasta que su dueño lo decida.
--  * platillos.presentaciones: null (un solo precio, como siempre) o
--      { "nombre": {"es":"Tamaño"}, "lista": [ { "id":"a1", "nombre": {"es":"Chico"}, "precio": 45, "on": true }, … ] }
--  * platillos.precio se mantiene solo: es el precio de la presentación más barata que esté disponible ("desde $45").
--  * menu_tienda: igual que en la 31, ahora también manda 'pres' de cada producto.
--  * El switch se guarda en tiendas.funciones / tiendas.preferencias, como las demás funciones.

alter table public.platillos add column if not exists presentaciones jsonb;
do $$ begin
  alter table public.platillos add constraint platillos_presentaciones_chk
    check (presentaciones is null or (jsonb_typeof(presentaciones) = 'object' and jsonb_typeof(presentaciones->'lista') = 'array'
           and jsonb_array_length(presentaciones->'lista') <= 20 and pg_column_size(presentaciones) < 8000));
exception when duplicate_object then null; end $$;

-- Quien solo cambia promociones no cambia los tamaños; quien puede cambiar precios, sí
create or replace function public.limitar_cambios_platillo() returns trigger
language plpgsql security definer set search_path = public as $$
declare pp boolean; pr boolean; po boolean;
begin
  if auth.uid() is null or public.puede(new.tienda_id, 'productos') then return new; end if;
  pr := public.puede(new.tienda_id, 'precios'); po := public.puede(new.tienda_id, 'promos');
  if not pr then new.precio := old.precio; new.disponible := old.disponible; new.presentaciones := old.presentaciones; end if;
  if not po then new.precio_oferta := old.precio_oferta; new.oferta_modo := old.oferta_modo; new.oferta_desde := old.oferta_desde;
                 new.oferta_hasta := old.oferta_hasta; new.oferta_dias := old.oferta_dias; end if;
  new.tienda_id := old.tienda_id; new.categoria_id := old.categoria_id; new.nombre := old.nombre; new.descripcion := old.descripcion;
  new.foto := old.foto; new.dibujo := old.dibujo; new.color := old.color; new.etiquetas := old.etiquetas; new.orden := old.orden;
  new.preparacion := old.preparacion;
  return new;
end $$;

-- El precio del producto es siempre el de su presentación más barata disponible (así "desde", promociones y paquetes siguen igual).
-- El nombre empieza con zz_ para que corra al final, después de limitar_cambios_platillo.
create or replace function public.precio_de_presentaciones() returns trigger
language plpgsql set search_path = public as $$
declare m numeric;
begin
  if new.presentaciones is null then return new; end if;
  select min((x->>'precio')::numeric) into m from jsonb_array_elements(new.presentaciones->'lista') x
    where coalesce((x->>'on')::boolean, true) and (x->>'precio') ~ '^\d+(\.\d+)?$';
  if m is null then
    select min((x->>'precio')::numeric) into m from jsonb_array_elements(new.presentaciones->'lista') x where (x->>'precio') ~ '^\d+(\.\d+)?$';
  end if;
  if m is not null then new.precio := m; end if;
  return new;
end $$;
drop trigger if exists zz_precio_presentaciones on public.platillos;
create trigger zz_precio_presentaciones before insert or update on public.platillos
  for each row execute function public.precio_de_presentaciones();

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
      select json_agg(json_build_object('id', c.id, 'nombre', c.nombre, 'foto', c.foto, 'platillos', coalesce((
        select json_agg(json_build_object('id', p.id, 'nombre', p.nombre, 'desc', p.descripcion, 'precio', p.precio,
               'oferta', case when p.precio_oferta is not null and p.precio_oferta < p.precio
                               and public.vigente(p.oferta_modo, p.oferta_desde, p.oferta_hasta, p.oferta_dias, t.zona_horaria)
                              then p.precio_oferta end,
               'oferta_hasta', case when p.oferta_modo = 'programada' then p.oferta_hasta end,
               'foto', p.foto, 'prep', p.preparacion, 'pres', p.presentaciones, 'dibujo', p.dibujo, 'color', p.color, 'etiquetas', p.etiquetas,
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
