-- 31: Estilo de menú "Por grupos" (ficha del producto al tocar su nombre)
--  Se puede correr más de una vez. Solo agrega columnas opcionales; no cambia nada de lo que ya existe.
--  * platillos.preparacion: "¿Cómo se prepara?" en español e inglés, { "es": "...", "en": "..." }.
--      Opcional. Si tiene varios renglones, el menú los muestra como pasos numerados.
--  * categorias.foto: foto del grupo (opcional). Si no hay, el menú usa la foto del primer producto del grupo.
--  * "¿Qué lleva?" usa lo que ya existe desde la migración 27 (tiendas.ingredientes).
--  * menu_tienda: igual que en la 25, ahora también manda 'prep' de cada producto y 'foto' de cada categoría.
--  * El estilo se guarda en tiendas.tema.estilo = 'grupos' (no necesita cambios en la base).

alter table public.platillos add column if not exists preparacion jsonb not null default '{}'::jsonb;
alter table public.categorias add column if not exists foto text;
do $$ begin
  alter table public.platillos add constraint platillos_preparacion_chk
    check (jsonb_typeof(preparacion) = 'object' and pg_column_size(preparacion) < 8000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.categorias add constraint categorias_foto_chk check (foto is null or length(foto) < 1000);
exception when duplicate_object then null; end $$;

-- Quien solo puede cambiar precios o promociones no cambia "¿Cómo se prepara?" (igual que la descripción; ver migración 18)
create or replace function public.limitar_cambios_platillo() returns trigger
language plpgsql security definer set search_path = public as $$
declare pp boolean; pr boolean; po boolean;
begin
  if auth.uid() is null or public.puede(new.tienda_id, 'productos') then return new; end if;
  pr := public.puede(new.tienda_id, 'precios'); po := public.puede(new.tienda_id, 'promos');
  if not pr then new.precio := old.precio; new.disponible := old.disponible; end if;
  if not po then new.precio_oferta := old.precio_oferta; new.oferta_modo := old.oferta_modo; new.oferta_desde := old.oferta_desde;
                 new.oferta_hasta := old.oferta_hasta; new.oferta_dias := old.oferta_dias; end if;
  new.tienda_id := old.tienda_id; new.categoria_id := old.categoria_id; new.nombre := old.nombre; new.descripcion := old.descripcion;
  new.foto := old.foto; new.dibujo := old.dibujo; new.color := old.color; new.etiquetas := old.etiquetas; new.orden := old.orden;
  new.preparacion := old.preparacion;
  return new;
end $$;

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
               'foto', p.foto, 'prep', p.preparacion, 'dibujo', p.dibujo, 'color', p.color, 'etiquetas', p.etiquetas,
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
