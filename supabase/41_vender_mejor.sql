-- 41: Vender mejor (versión 2.1.0)
--  Se puede correr más de una vez. Solo agrega columnas opcionales y funciones; ningún producto, pedido ni tienda cambia por sí solo.
--  * platillos.extra: { variantes, fotos, cant, cotizar, anticipo } → tallas y colores, varias fotos, cantidad a la medida, producto a cotizar y anticipo
--  * platillos.quedan: cuántos quedan (null = no se cuentan). Baja con cada pedido y regresa si se cancela. Las pruebas no lo mueven.
--  * platillos.agotado_hasta: "Se acabó por hoy"; al día siguiente regresa solo.
--  * pedidos.regalo, anticipo, temporada y descontado.
--  * tiendas.secciones (portada por secciones) y tiendas.temporadas (catálogo con fechas y tope por día).
--  * Los switches se guardan en tiendas.funciones / tiendas.preferencias, como las demás funciones.

alter table public.platillos add column if not exists extra jsonb, add column if not exists quedan integer, add column if not exists agotado_hasta date;
alter table public.pedidos add column if not exists regalo jsonb, add column if not exists anticipo numeric(10,2),
  add column if not exists temporada text, add column if not exists descontado jsonb;
alter table public.tiendas add column if not exists secciones jsonb not null default '{}'::jsonb, add column if not exists temporadas jsonb not null default '[]'::jsonb;
do $$ begin
  alter table public.platillos add constraint platillos_extra_chk check (extra is null or (jsonb_typeof(extra) = 'object' and pg_column_size(extra) < 12000));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.platillos add constraint platillos_quedan_chk check (quedan is null or quedan between 0 and 99999);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_secciones_chk check (jsonb_typeof(secciones) = 'object' and pg_column_size(secciones) < 12000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_temporadas_chk check (jsonb_typeof(temporadas) = 'array' and pg_column_size(temporadas) < 12000);
exception when duplicate_object then null; end $$;
create index if not exists pedidos_temporada_idx on public.pedidos (tienda_id, temporada) where temporada is not null;

-- El día de hoy en la zona horaria de cada tienda
create or replace function public.hoy_tienda(p_tz text) returns date
language sql stable set search_path = public as $$ select (now() at time zone coalesce(nullif(p_tz, ''), 'America/Mexico_City'))::date $$;

-- En el plan Gratis también se cuentan existencias
create or replace function public.plan_incluye(p jsonb, p_clave text) returns boolean
language sql stable as $$ select not public.plan_gratis(p) or p_clave = any(array['pedidos', 'quedan']) $$;

CREATE OR REPLACE FUNCTION public.menu_tienda(p_slug text)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object(
    'tienda', public.tienda_publica(t),
    'categorias', coalesce((
      select json_agg(json_build_object('id', c.id, 'nombre', c.nombre, 'foto', c.foto, 'platillos', coalesce((
        select json_agg(json_build_object('id', p.id, 'nombre', p.nombre, 'desc', p.descripcion, 'precio', p.precio,
               'oferta', case when p.precio_oferta is not null and p.precio_oferta < p.precio
                               and public.vigente(p.oferta_modo, p.oferta_desde, p.oferta_hasta, p.oferta_dias, t.zona_horaria)
                              then p.precio_oferta end,
               'oferta_hasta', case when p.oferta_modo = 'programada' then p.oferta_hasta end,
               'foto', p.foto, 'prep', p.preparacion, 'pres', p.presentaciones, 'extra', p.extra, 'quedan', p.quedan,
               'hoy_no', p.agotado_hasta >= public.hoy_tienda(t.zona_horaria), 'dibujo', p.dibujo, 'color', p.color, 'etiquetas', p.etiquetas,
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

CREATE OR REPLACE FUNCTION public.limitar_cambios_platillo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pp boolean; pr boolean; po boolean;
begin
  if coalesce(current_setting('menuqr.stock', true), '') = 'si' then return new; end if;   -- lo bajó un pedido, no una persona
  if auth.uid() is null or public.puede(new.tienda_id, 'productos') then return new; end if;
  pr := public.puede(new.tienda_id, 'precios'); po := public.puede(new.tienda_id, 'promos');
  if not pr then new.precio := old.precio; new.disponible := old.disponible; new.presentaciones := old.presentaciones;
                 new.quedan := old.quedan; new.agotado_hasta := old.agotado_hasta; end if;
  if not po then new.precio_oferta := old.precio_oferta; new.oferta_modo := old.oferta_modo; new.oferta_desde := old.oferta_desde;
                 new.oferta_hasta := old.oferta_hasta; new.oferta_dias := old.oferta_dias; end if;
  new.tienda_id := old.tienda_id; new.categoria_id := old.categoria_id; new.nombre := old.nombre; new.descripcion := old.descripcion;
  new.foto := old.foto; new.dibujo := old.dibujo; new.color := old.color; new.etiquetas := old.etiquetas; new.orden := old.orden;
  new.preparacion := old.preparacion; new.extra := old.extra;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.anotar_historial()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_fila jsonb := coalesce(v_new, v_old);
  v_tienda uuid; v_objeto text; v_det jsonb := null; k text;
  ignorar text[] := array['actualizado','orden','creado'];
begin
  -- Solo cambios hechos por una persona con sesión (no clientes anónimos ni procesos internos),
  -- y nada mientras se borra una tienda completa.
  if coalesce(current_setting('menuqr.stock', true), '') = 'si' then return null; end if;   -- cada venta baja existencias; no se anota
  if v_uid is null or coalesce(current_setting('app.borrando_tienda', true), '') = 'si' then
    return null;
  end if;

  if tg_table_name = 'tiendas' then v_tienda := (v_fila->>'id')::uuid;
  elsif tg_table_name = 'opciones' then
    select g.tienda_id into v_tienda from public.grupos_opciones g where g.id = (v_fila->>'grupo_id')::uuid;
  else v_tienda := (v_fila->>'tienda_id')::uuid;
  end if;
  if v_tienda is null or not exists (select 1 from public.tiendas where id = v_tienda) then return null; end if;

  v_objeto := coalesce(v_fila->'nombre'->>'es', v_fila->>'nombre', v_fila->>'descripcion', v_fila->>'celular');
  if tg_table_name = 'miembros' then
    select email into v_objeto from auth.users where id = (v_fila->>'user_id')::uuid;
  elsif tg_table_name = 'clientes' then
    v_objeto := coalesce(v_fila->>'nombre', '') || ' ' || coalesce(v_fila->>'celular', '');
  elsif tg_table_name = 'visitas' then
    select coalesce(c.nombre, c.celular) into v_objeto from public.clientes c where c.id = (v_fila->>'cliente_id')::uuid;
  end if;

  if tg_op = 'UPDATE' then
    v_det := '{}'::jsonb;
    for k in select jsonb_object_keys(v_new) loop
      if not (k = any(ignorar)) and (v_new->k) is distinct from (v_old->k) then
        v_det := v_det || jsonb_build_object(k, jsonb_build_object(
          'antes', case when pg_column_size(v_old->k) < 400 then v_old->k else '"…"'::jsonb end,
          'ahora', case when pg_column_size(v_new->k) < 400 then v_new->k else '"…"'::jsonb end));
      end if;
    end loop;
    if v_det = '{}'::jsonb then return null; end if;   -- solo cambió el orden o la fecha
  end if;

  insert into public.historial (tienda_id, user_id, correo, tabla, accion, objeto, detalle)
  values (v_tienda, v_uid, (select email from auth.users where id = v_uid), tg_table_name,
          case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'cambiar' else 'borrar' end,
          left(trim(v_objeto), 120), v_det);
  return null;
end $function$;

-- Los productos de un pedido ahora también guardan lo que el cliente escribió, si es a cotizar y qué lleva un paquete
CREATE OR REPLACE FUNCTION public.pedido_limpia_items(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare r jsonb := '[]'::jsonb; x jsonb; i int := 0;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return r; end if;
  for x in select * from jsonb_array_elements(p) loop
    exit when i >= 60;
    if jsonb_typeof(x) = 'object' and coalesce(btrim(x->>'nombre'), '') <> '' then
      r := r || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'pid', case when x->>'pid' ~ '^[0-9a-f-]{36}$' then x->>'pid' end,
        'nombre', left(btrim(x->>'nombre'), 120),
        'opciones', nullif(left(btrim(coalesce(x->>'opciones', '')), 300), ''),
        'cant', case when (x->>'cant') ~ '^[0-9]{1,3}$' then least((x->>'cant')::int, 999) else 1 end,
        'precio', case when (x->>'precio') ~ '^[0-9]+(\.[0-9]+)?$' and (x->>'precio')::numeric < 100000 then round((x->>'precio')::numeric, 2) end,
        'cot', case when x->'cot' = 'true'::jsonb then true end,
        'nota', nullif(left(btrim(coalesce(x->>'nota', '')), 400), ''),
        'lleva', case when jsonb_typeof(x->'lleva') = 'array' then (select jsonb_agg(jsonb_build_object('p', y->>'p', 'c', (y->>'c')::int))
                   from (select y from jsonb_array_elements(x->'lleva') y limit 20) z where y->>'p' ~ '^[0-9a-f-]{36}$' and y->>'c' ~ '^[0-9]{1,2}$') end)));
      i := i + 1;
    end if;
  end loop;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.plataforma_registro()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select '{"pasos3":true,"ejemplos":true,"juego_espera":true,"avance":true,"demo":true}'::jsonb || coalesce((select registro from public.ajustes where id), '{}'::jsonb);
$function$;

CREATE OR REPLACE FUNCTION public.super_fijar_registro(p_clave text, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.es_super() then raise exception 'Solo el súper administrador puede cambiar esto'; end if;
  if p_clave is null or p_clave not in ('pasos3','ejemplos','juego_espera','avance','demo') then raise exception 'Esa opción no existe'; end if;
  insert into public.ajustes (id, registro, actualizado) values (true, public.plataforma_registro() || jsonb_build_object(p_clave, coalesce(p_on, true)), now())
  on conflict (id) do update set registro = excluded.registro, actualizado = now();
  return public.plataforma_registro();
end $function$;

/* ---------- Cuántos quedan ---------- */
create or replace function public.pedido_descuenta() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tiendas; r record; hecho jsonb := '{}'::jsonb; mostrador boolean := coalesce(current_setting('menuqr.manual', true), '') = 'si';
begin
  if new.prueba or jsonb_typeof(new.detalle) is distinct from 'array' then return new; end if;
  select * into t from public.tiendas where id = new.tienda_id;
  if not public.tienda_fun(t, 'quedan') then return new; end if;
  for r in
    select p.id, p.nombre->>'es' as nombre, p.quedan, u.n
      from public.platillos p
      join (select k, sum(n)::int as n from (
              select x->>'pid' as k, coalesce((x->>'cant')::int, 1) as n from jsonb_array_elements(new.detalle) x where x->>'pid' is not null
              union all
              select y->>'p', coalesce((x->>'cant')::int, 1) * (y->>'c')::int from jsonb_array_elements(new.detalle) x, jsonb_array_elements(coalesce(x->'lleva', '[]'::jsonb)) y
            ) a group by k) u on u.k = p.id::text
     where p.tienda_id = new.tienda_id and p.quedan is not null
     order by p.id for update of p
  loop
    -- Lo que toma el dueño en su mostrador siempre pasa; el pedido de un cliente no puede llevarse más de lo que hay
    if r.n > r.quedan and not mostrador then raise exception '%|%', r.nombre, r.quedan using errcode = 'MQ001'; end if;
    hecho := hecho || jsonb_build_object(r.id::text, least(r.n, r.quedan));
    perform set_config('menuqr.stock', 'si', true);
    update public.platillos set quedan = greatest(0, quedan - r.n) where id = r.id;
    perform set_config('menuqr.stock', '', true);
  end loop;
  if hecho <> '{}'::jsonb then new.descontado := hecho; end if;
  return new;
end $$;
drop trigger if exists pedido_descuenta on public.pedidos;
create trigger pedido_descuenta before insert on public.pedidos for each row execute function public.pedido_descuenta();

-- Si se cancela, lo que se había apartado regresa. Si se reactiva, se vuelve a apartar.
create or replace function public.pedido_regresa() returns trigger
language plpgsql security definer set search_path = public as $$
declare s int := case when new.estado = 'cancelado' then 1 else -1 end;
begin
  if new.descontado is null or (new.estado = 'cancelado') = (old.estado = 'cancelado') then return null; end if;
  perform set_config('menuqr.stock', 'si', true);
  update public.platillos p set quedan = least(99999, greatest(0, p.quedan + s * (d.value)::int))
    from jsonb_each_text(new.descontado) d where p.id::text = d.key and p.tienda_id = new.tienda_id and p.quedan is not null;
  perform set_config('menuqr.stock', '', true);
  return null;
end $$;
drop trigger if exists pedido_regresa on public.pedidos;
create trigger pedido_regresa after update of estado on public.pedidos for each row execute function public.pedido_regresa();

-- Lo que hay en este momento, para revisar el carrito antes de pedir: solo lo que está limitado
create or replace function public.tienda_hay(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(p.id, case when not p.disponible or p.agotado_hasta >= public.hoy_tienda(t.zona_horaria) then 0 else p.quedan end), '{}'::json)
    from public.tiendas t join public.platillos p on p.tienda_id = t.id
   where t.slug = p_slug and t.activa and (p.quedan is not null or not p.disponible or p.agotado_hasta >= public.hoy_tienda(t.zona_horaria))
$$;

/* ---------- Regalo, anticipo y temporadas ---------- */
create or replace function public.pedido_calcula_anticipo(p_tienda uuid, p_items jsonb) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(round(coalesce((x->>'cant')::int, 1) * (x->>'precio')::numeric * least(100, (p.extra->>'anticipo')::numeric) / 100)), 0)
    from jsonb_array_elements(p_items) x join public.platillos p on p.id::text = x->>'pid' and p.tienda_id = p_tienda
   where x->>'precio' is not null and p.extra->>'anticipo' ~ '^[0-9]{1,3}$'
$$;

create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare res json; g jsonb := p_datos->'regalo'; o public.pedidos; t public.tiendas; ant numeric := 0; te jsonb; dia date; n int; reg jsonb;
begin
  if exists (select 1 from public.pedidos where codigo = p_codigo) then   -- ya estaba registrado: se manda igual
    return public.con_numero(public.registrar_pedido2_sin_numero(p_slug, p_token, p_dispositivo, p_codigo, p_datos)::jsonb)::json;
  end if;
  begin
    res := public.registrar_pedido2_sin_numero(p_slug, p_token, p_dispositivo, p_codigo, p_datos);
    if res is null or (res->>'id') is null then return res; end if;
    select * into o from public.pedidos where id = (res->>'id')::bigint;
    select * into t from public.tiendas where id = o.tienda_id;
    if jsonb_typeof(g) = 'object' and public.tienda_fun(t, 'regalo') then
      reg := jsonb_strip_nulls(jsonb_build_object('para', left(nullif(btrim(coalesce(g->>'para', '')), ''), 60),
               'tel', left(nullif(regexp_replace(coalesce(g->>'tel', ''), '\D', '', 'g'), ''), 15), 'nota', left(nullif(btrim(coalesce(g->>'nota', '')), ''), 300)));
      if reg = '{}'::jsonb then reg := null; end if;
    end if;
    if o.modo <> 'mesa' and public.tienda_fun(t, 'anticipo') then ant := least(public.pedido_calcula_anticipo(t.id, o.detalle), coalesce(o.total, 0)); end if;
    -- Tope por día de una temporada: cuenta los pedidos para el día en que se entregan
    if public.tienda_fun(t, 'temporadas') then
      select x into te from jsonb_array_elements(t.temporadas) x
       where coalesce((x->>'on')::boolean, true) and public.hoy_tienda(t.zona_horaria) between coalesce(nullif(x->>'desde', '')::date, '-infinity') and coalesce(nullif(x->>'hasta', '')::date, 'infinity')
         and exists (select 1 from jsonb_array_elements(o.detalle) i join public.platillos p on p.id::text = i->>'pid' where p.tienda_id = t.id and x->'cats' ? p.categoria_id::text) limit 1;
      if te is not null and te->>'tope' ~ '^[1-9][0-9]{0,3}$' then
        perform pg_advisory_xact_lock(hashtextextended('temporada:' || t.id::text, 0));
        dia := (coalesce(o.programado, o.creado) at time zone t.zona_horaria)::date;
        select count(*) into n from public.pedidos_reales p where p.tienda_id = t.id and p.estado <> 'cancelado' and p.id <> o.id
           and p.id in (select id from public.pedidos where tienda_id = t.id and temporada = te->>'id')
           and (coalesce(p.programado, p.creado) at time zone t.zona_horaria)::date = dia;
        if n >= (te->>'tope')::int then raise exception '%|%', te->>'nombre', dia using errcode = 'MQ002'; end if;
      end if;
    end if;
    if reg is not null or ant > 0 or te is not null then
      update public.pedidos set regalo = reg, temporada = te->>'id', anticipo = nullif(ant, 0), pago_estado = case when ant > 0 then coalesce(pago_estado, 'por_confirmar') else pago_estado end where id = o.id;
    end if;
  exception
    when sqlstate 'MQ001' then return json_build_object('error', 'agotado', 'nombre', split_part(sqlerrm, '|', 1), 'quedan', split_part(sqlerrm, '|', 2)::int);
    when sqlstate 'MQ002' then return json_build_object('error', 'lleno', 'nombre', split_part(sqlerrm, '|', 1), 'dia', split_part(sqlerrm, '|', 2));
  end;
  return public.con_numero(res::jsonb)::json;
end $$;

-- Las listas de pedidos dicen si es regalo o si falta poner precio (sin datos personales: la pantalla de turnos es pública)
create or replace function public.con_numero(j jsonb) returns jsonb
language sql set search_path = public as $$
  select case when jsonb_typeof(j) = 'object' and (j->>'id') ~ '^[0-9]{1,18}$'
              then j || coalesce((select jsonb_build_object('numero', p.numero) || case when p.prueba then '{"prueba":true}'::jsonb else '{}'::jsonb end
                                         || case when p.regalo is not null then '{"es_regalo":true}'::jsonb else '{}'::jsonb end
                                         || case when p.detalle @> '[{"cot":true}]'::jsonb and exists (select 1 from jsonb_array_elements(p.detalle) x where x->'cot' = 'true'::jsonb and x->>'precio' is null)
                                                 then '{"por_cotizar":true}'::jsonb else '{}'::jsonb end
                                    from public.pedidos p where p.id = (j->>'id')::bigint), jsonb_build_object('numero', null))
              else j end
$$;

-- Detalle completo: lo ven el dueño (tienda_pedido) y el cliente con el link de su pedido (pedido_ver)
create or replace function public.pedido_con_extras(j jsonb) returns jsonb
language sql stable set search_path = public as $$
  select case when jsonb_typeof(j) = 'object' and (j->>'id') ~ '^[0-9]{1,18}$'
    then j || coalesce((select jsonb_strip_nulls(jsonb_build_object('regalo', p.regalo, 'anticipo', p.anticipo,
                'temporada', (select x->>'nombre' from jsonb_array_elements(t.temporadas) x where x->>'id' = p.temporada limit 1),
                'pago_info', case when p.anticipo is not null then t.pago end))
              from public.pedidos p join public.tiendas t on t.id = p.tienda_id where p.id = (j->>'id')::bigint), '{}'::jsonb)
    else j end
$$;
create or replace function public.pedido_ver(p_codigo text) returns json language sql security definer set search_path = public as $$
  select public.pedido_con_extras(public.con_numero(public.pedido_ver_sin_numero(p_codigo)::jsonb))::json
$$;
create or replace function public.tienda_pedido(p_id bigint) returns json language sql security definer set search_path = public as $$
  select public.pedido_con_extras(public.con_numero(public.tienda_pedido_sin_numero(p_id)::jsonb))::json
$$;

-- El repartidor sabe si es regalo (a quién se entrega) y cuánto falta por cobrar si ya dieron anticipo
do $$ begin
  if to_regprocedure('public.entrega_ver_sin_extras(text,text)') is null then alter function public.entrega_ver(text, text) rename to entrega_ver_sin_extras; end if;
end $$;
create or replace function public.entrega_ver(p_codigo text, p_clave text) returns json language sql stable security definer set search_path = public as $$
  select (j || coalesce((select jsonb_strip_nulls(jsonb_build_object('regalo', p.regalo - 'nota', 'anticipo', p.anticipo)) from public.pedidos p where p.id = (j->>'id')::bigint), '{}'::jsonb))::json
    from (select public.entrega_ver_sin_extras(p_codigo, p_clave)::jsonb j) s where j is not null and jsonb_typeof(j) = 'object'
$$;
revoke execute on function public.entrega_ver_sin_extras(text, text) from public, anon, authenticated;
revoke execute on function public.entrega_ver(text, text) from public;
grant execute on function public.entrega_ver(text, text) to anon, authenticated;

/* ---------- Producto a cotizar: la tienda pone el precio y el cliente recibe el mensaje ---------- */
create or replace function public.tienda_cotizar(p_id bigint, p_precios jsonb, p_mensaje text default null) returns json
language plpgsql security definer set search_path = public as $$
declare o public.pedidos; t public.tiendas; det jsonb := '[]'::jsonb; x jsonb; i int := 0; v numeric; tot numeric; ant numeric; txt text := left(btrim(coalesce(p_mensaje, '')), 1000);
begin
  select * into o from public.pedidos where id = p_id for update;
  if o.id is null or not public.es_miembro(o.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  tot := coalesce(o.total, 0);
  for x in select * from jsonb_array_elements(coalesce(o.detalle, '[]'::jsonb)) loop
    if x->'cot' = 'true'::jsonb and (p_precios->>(i::text)) ~ '^[0-9]{1,6}(\.[0-9]{1,2})?$' then
      v := (p_precios->>(i::text))::numeric;
      tot := tot + (v - coalesce((x->>'precio')::numeric, 0)) * coalesce((x->>'cant')::int, 1);
      x := x || jsonb_build_object('precio', v);
    end if;
    det := det || jsonb_build_array(x); i := i + 1;
  end loop;
  select * into t from public.tiendas where id = o.tienda_id;
  ant := o.anticipo;
  if o.modo <> 'mesa' and public.tienda_fun(t, 'anticipo') and coalesce(o.pago_estado, '') not in ('confirmado', 'en_revision') then
    ant := nullif(least(public.pedido_calcula_anticipo(o.tienda_id, det), tot), 0);
  end if;
  update public.pedidos set detalle = det, total = tot, anticipo = ant, actualizado = now(),
         pago_estado = case when ant is not null then coalesce(pago_estado, 'por_confirmar') else pago_estado end where id = o.id;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (o.id, 'tienda', txt); end if;
  return json_build_object('total', tot, 'anticipo', ant);
end $$;

-- Para la vista previa al compartir el link de un producto
create or replace function public.producto_vista_previa(p_slug text, p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('nombre', p.nombre->>'es', 'desc', p.descripcion->>'es', 'foto', p.foto,
           'precio', case when coalesce((p.extra->>'cotizar')::boolean, false) then null else p.precio end, 'desde', p.presentaciones is not null)
    from public.platillos p join public.tiendas t on t.id = p.tienda_id
   where t.slug = p_slug and t.activa and p.id = p_id and p.disponible
     and coalesce(t.funciones->'link_producto', 'true'::jsonb) <> 'false'::jsonb
$$;

revoke execute on function public.pedido_descuenta(), public.pedido_regresa(), public.pedido_calcula_anticipo(uuid, jsonb), public.pedido_con_extras(jsonb),
  public.tienda_cotizar(bigint, jsonb, text) from public, anon, authenticated;
grant execute on function public.tienda_cotizar(bigint, jsonb, text) to authenticated;
grant execute on function public.tienda_hay(text), public.producto_vista_previa(text, uuid), public.hoy_tienda(text) to anon, authenticated;
notify pgrst, 'reload schema';
