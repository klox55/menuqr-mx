-- =====================================================================
-- 16) Funciones por tienda, administrador de pedidos con chat,
--     encuesta de satisfacción y calificaciones de productos
--
--  * tiendas.funciones: el súper admin prende o apaga funciones de cada
--    tienda ({"pedidos": false, "opiniones": false…}). Lo que no aparece
--    está prendido. Solo el súper admin puede cambiarlo (lo cuida un trigger).
--  * tiendas.mensajes_pedido: textos que la tienda personalizó para avisar
--    "Aceptado", "Listo", etc. Vacío = se usan los textos de la plataforma.
--  * tiendas.resenas_activas: la tienda decide si muestra estrellas en su menú.
--  * pedidos: ahora guarda el pedido completo (productos, nombre, teléfono,
--    dirección, pago), su estado y un código único para el link de seguimiento.
--  * pedido_mensajes: chat entre el cliente (link del pedido) y la tienda (panel).
--  * encuestas / resenas: opinión del pedido y estrellas por producto
--    (con la opción que eligió, por ejemplo el sabor).
--  * El cliente nunca toca las tablas: todo pasa por funciones.
--
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- ---------- 1) Columnas nuevas en tiendas ----------
alter table public.tiendas add column if not exists funciones jsonb not null default '{}'::jsonb;
alter table public.tiendas add column if not exists mensajes_pedido jsonb not null default '{}'::jsonb;
alter table public.tiendas add column if not exists resenas_activas boolean not null default true;
-- pedido_config: {directo: true} = el menú muestra "Realizar pedido" (sin WhatsApp) y el cliente recibe su link;
--   estados: {preparando: {on: false}, listo: {nombre: "Ya puedes pasar"}} = pasos del seguimiento de cada tienda.
alter table public.tiendas add column if not exists pedido_config jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.tiendas add constraint tiendas_funciones_chk check (jsonb_typeof(funciones) = 'object');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_mensajes_pedido_chk
    check (jsonb_typeof(mensajes_pedido) = 'object' and pg_column_size(mensajes_pedido) < 8000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_pedido_config_chk
    check (jsonb_typeof(pedido_config) = 'object' and pg_column_size(pedido_config) < 4000);
exception when duplicate_object then null; end $$;

-- Solo el súper admin cambia las funciones de una tienda (el dueño puede editar lo demás).
create or replace function public.proteger_funciones() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- (auth.uid() vacío = SQL Editor o procesos del servidor, que sí pueden)
  if new.funciones is distinct from old.funciones and auth.uid() is not null and not coalesce(public.es_super(), false) then
    new.funciones := old.funciones;
  end if;
  return new;
end $$;
drop trigger if exists proteger_funciones on public.tiendas;
create trigger proteger_funciones before update on public.tiendas
  for each row execute function public.proteger_funciones();

create or replace function public.funcion_on(p_funciones jsonb, p_clave text) returns boolean
language sql immutable as $$ select coalesce(p_funciones -> p_clave, 'true'::jsonb) is distinct from 'false'::jsonb $$;

-- ---------- 2) Pedidos completos con estado ----------
alter table public.pedidos add column if not exists codigo text;
alter table public.pedidos add column if not exists estado text not null default 'nuevo';
alter table public.pedidos add column if not exists detalle jsonb;
alter table public.pedidos add column if not exists cliente_nombre text;
alter table public.pedidos add column if not exists cliente_tel text;
alter table public.pedidos add column if not exists direccion text;
alter table public.pedidos add column if not exists referencia text;
alter table public.pedidos add column if not exists pago text;
alter table public.pedidos add column if not exists notas text;
alter table public.pedidos add column if not exists actualizado timestamptz not null default now();
do $$ begin
  alter table public.pedidos add constraint pedidos_estado_chk
    check (estado in ('nuevo','aceptado','preparando','listo','en_camino','entregado','cancelado'));
exception when duplicate_object then null; end $$;
create unique index if not exists pedidos_codigo_idx on public.pedidos (codigo) where codigo is not null;
create index if not exists pedidos_tienda_estado_idx on public.pedidos (tienda_id, estado, creado desc);
-- Los pedidos de antes (sin detalle) no deben salir como pendientes
update public.pedidos set estado = 'entregado' where codigo is null and estado = 'nuevo';

create table if not exists public.pedido_mensajes (
  id        bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos(id) on delete cascade,
  de        text not null check (de in ('cliente','tienda')),
  texto     text not null check (char_length(texto) between 1 and 1000),
  leido     boolean not null default false,
  creado    timestamptz not null default now()
);
create index if not exists pedido_mensajes_pedido_idx on public.pedido_mensajes (pedido_id, creado);
alter table public.pedido_mensajes enable row level security;

create table if not exists public.encuestas (
  id         bigint generated always as identity primary key,
  pedido_id  bigint not null unique references public.pedidos(id) on delete cascade,
  tienda_id  uuid not null references public.tiendas(id) on delete cascade,
  estrellas  int not null check (estrellas between 1 and 5),
  sabor      int check (sabor between 1 and 5),
  tiempo     int check (tiempo between 1 and 5),
  atencion   int check (atencion between 1 and 5),
  comentario text check (char_length(comentario) <= 500),
  creado     timestamptz not null default now()
);
create index if not exists encuestas_tienda_idx on public.encuestas (tienda_id, creado desc);
alter table public.encuestas enable row level security;

create table if not exists public.resenas (
  id          bigint generated always as identity primary key,
  tienda_id   uuid not null references public.tiendas(id) on delete cascade,
  pedido_id   bigint not null references public.pedidos(id) on delete cascade,
  platillo_id uuid not null references public.platillos(id) on delete cascade,
  opcion      text not null default '' check (char_length(opcion) <= 160),
  estrellas   int not null check (estrellas between 1 and 5),
  comentario  text check (char_length(comentario) <= 300),
  nombre      text check (char_length(nombre) <= 40),
  oculta      boolean not null default false,
  creado      timestamptz not null default now(),
  unique (pedido_id, platillo_id, opcion)
);
create index if not exists resenas_platillo_idx on public.resenas (platillo_id, creado desc);
create index if not exists resenas_tienda_idx on public.resenas (tienda_id, creado desc);
alter table public.resenas enable row level security;

-- Limpia la lista de productos que manda el menú: [{pid, nombre, opciones, cant, precio}]
create or replace function public.pedido_limpia_items(p jsonb) returns jsonb
language plpgsql immutable as $$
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
        'precio', case when (x->>'precio') ~ '^[0-9]+(\.[0-9]+)?$' and (x->>'precio')::numeric < 100000 then round((x->>'precio')::numeric, 2) end)));
      i := i + 1;
    end if;
  end loop;
  return r;
end $$;

-- El menú registra el pedido al tocar "Enviar por WhatsApp". El código lo genera el teléfono
-- para poder poner el link de seguimiento en el mismo mensaje de WhatsApp.
create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; v_cuenta uuid; d jsonb := coalesce(p_datos, '{}'::jsonb); v_modo text := d->>'modo';
        dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40); v_id bigint;
        num numeric; tx text;
begin
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null or v_modo not in ('domicilio','recoger','mesa') or not public.funcion_on(t.funciones, 'pedidos') then return null; end if;
  if p_codigo is null or p_codigo !~ '^[A-Za-z0-9]{16,32}$' then return null; end if;
  select id into v_id from public.pedidos where codigo = p_codigo;
  if v_id is not null then return json_build_object('codigo', p_codigo, 'id', v_id); end if;   -- doble toque
  if p_token is not null and t.cuentas_activas then v_cuenta := public.cuenta_de_token(p_token); end if;
  if dis is null and v_cuenta is null then return null; end if;
  if (select count(*) from public.pedidos where creado > now() - interval '1 day'
        and ((dis is not null and dispositivo = dis) or (v_cuenta is not null and cuenta_id = v_cuenta))) >= 30 then return null; end if;
  insert into public.pedidos (tienda_id, cuenta_id, dispositivo, modo, total, envio, piezas, mesa, colonia, lat, lng,
                              codigo, estado, detalle, cliente_nombre, cliente_tel, direccion, referencia, pago, notas)
  values (t.id, v_cuenta, dis, v_modo,
    case when (d->>'total') ~ '^[0-9]+(\.[0-9]+)?$' and (d->>'total')::numeric <= 100000 then round((d->>'total')::numeric, 2) end,
    case when (d->>'envio') ~ '^[0-9]+(\.[0-9]+)?$' and (d->>'envio')::numeric <= 10000 then round((d->>'envio')::numeric, 2) end,
    case when (d->>'piezas') ~ '^[0-9]{1,4}$' then (d->>'piezas')::int end,
    case when v_modo = 'mesa' and (d->>'mesa') ~ '^[0-9]{1,4}$' then (d->>'mesa')::int end,
    case when v_modo = 'domicilio' then left(nullif(btrim(coalesce(d->>'colonia', '')), ''), 60) end,
    case when v_modo = 'domicilio' and (d->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and abs((d->>'lat')::numeric) <= 90 then round((d->>'lat')::numeric, 6) end,
    case when v_modo = 'domicilio' and (d->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$' and abs((d->>'lng')::numeric) <= 180 then round((d->>'lng')::numeric, 6) end,
    p_codigo, 'nuevo', public.pedido_limpia_items(d->'items'),
    left(nullif(btrim(coalesce(d->>'nombre', '')), ''), 60),
    left(nullif(regexp_replace(coalesce(d->>'tel', ''), '\D', '', 'g'), ''), 15),
    case when v_modo = 'domicilio' then left(nullif(btrim(coalesce(d->>'direccion', '')), ''), 200) end,
    left(nullif(btrim(coalesce(d->>'referencia', '')), ''), 160),
    left(nullif(btrim(coalesce(d->>'pago', '')), ''), 120),
    left(nullif(btrim(coalesce(d->>'notas', '')), ''), 300))
  returning id into v_id;
  return json_build_object('codigo', p_codigo, 'id', v_id);
end $$;

-- ---------- 3) Lo que ve el cliente con su link (pedido.html?c=CÓDIGO) ----------
create or replace function public.pedido_ver(p_codigo text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then return null; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  update public.pedido_mensajes set leido = true where pedido_id = p.id and de = 'tienda' and not leido;
  return json_build_object(
    'id', p.id, 'estado', p.estado, 'modo', p.modo, 'total', p.total, 'envio', p.envio, 'mesa', p.mesa,
    'items', coalesce(p.detalle, '[]'::jsonb), 'nombre', p.cliente_nombre, 'pago', p.pago,
    'creado', p.creado, 'actualizado', p.actualizado,
    'tienda', json_build_object('nombre', t.nombre, 'slug', t.slug, 'whatsapp', t.whatsapp, 'tema', t.tema),
    'chat', public.funcion_on(t.funciones, 'seguimiento'),
    'opiniones', public.funcion_on(t.funciones, 'opiniones'),
    'resenas', public.funcion_on(t.funciones, 'opiniones') and t.resenas_activas,
    'config', coalesce(t.pedido_config, '{}'::jsonb),
    'encuesta', (select json_build_object('estrellas', e.estrellas) from public.encuestas e where e.pedido_id = p.id),
    'mensajes', coalesce((select json_agg(json_build_object('de', m.de, 'texto', m.texto, 'creado', m.creado) order by m.creado)
                          from public.pedido_mensajes m where m.pedido_id = p.id), '[]'::json));
end $$;

create or replace function public.pedido_escribir(p_codigo text, p_texto text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; f jsonb; txt text := left(btrim(coalesce(p_texto, '')), 1000);
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  select funciones into f from public.tiendas where id = p.tienda_id;
  if not public.funcion_on(f, 'seguimiento') then raise exception 'chat_apagado' using errcode = 'P0001'; end if;
  if txt = '' then return; end if;
  if p.creado < now() - interval '7 days' then raise exception 'pedido_viejo' using errcode = 'P0001'; end if;
  if (select count(*) from public.pedido_mensajes where pedido_id = p.id and de = 'cliente' and creado > now() - interval '1 hour') >= 20 then
    raise exception 'demasiados' using errcode = 'P0001'; end if;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'cliente', txt);
end $$;

-- Encuesta del pedido + estrellas por producto. p_datos:
-- {estrellas, sabor, tiempo, atencion, comentario, productos: [{i: posición en el pedido, estrellas, comentario}]}
create or replace function public.encuesta_enviar(p_codigo text, p_datos jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas; d jsonb := coalesce(p_datos, '{}'::jsonb); x jsonb; it jsonb; i int;
        nom text;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  if not public.funcion_on(t.funciones, 'opiniones') then raise exception 'apagado' using errcode = 'P0001'; end if;
  if p.estado = 'cancelado' or (p.estado <> 'entregado' and p.creado > now() - interval '2 hours') then
    raise exception 'aun_no' using errcode = 'P0001'; end if;
  if exists (select 1 from public.encuestas where pedido_id = p.id) then raise exception 'ya_respondida' using errcode = 'P0001'; end if;
  if coalesce(d->>'estrellas', '') !~ '^[1-5]$' then raise exception 'faltan_estrellas' using errcode = 'P0001'; end if;
  insert into public.encuestas (pedido_id, tienda_id, estrellas, sabor, tiempo, atencion, comentario)
  values (p.id, p.tienda_id, (d->>'estrellas')::int,
    case when coalesce(d->>'sabor', '') ~ '^[1-5]$' then (d->>'sabor')::int end,
    case when coalesce(d->>'tiempo', '') ~ '^[1-5]$' then (d->>'tiempo')::int end,
    case when coalesce(d->>'atencion', '') ~ '^[1-5]$' then (d->>'atencion')::int end,
    left(nullif(btrim(coalesce(d->>'comentario', '')), ''), 500));
  if not t.resenas_activas or jsonb_typeof(d->'productos') <> 'array' then return; end if;
  nom := nullif(split_part(btrim(coalesce(p.cliente_nombre, '')), ' ', 1), '');
  for x in select * from jsonb_array_elements(d->'productos') loop
    if coalesce(x->>'i', '') !~ '^[0-9]{1,2}$' or coalesce(x->>'estrellas', '') !~ '^[1-5]$' then continue; end if;
    i := (x->>'i')::int; it := p.detalle -> i;
    if it is null or coalesce(it->>'pid', '') = '' then continue; end if;
    if not exists (select 1 from public.platillos where id = (it->>'pid')::uuid and tienda_id = p.tienda_id) then continue; end if;
    insert into public.resenas (tienda_id, pedido_id, platillo_id, opcion, estrellas, comentario, nombre)
    values (p.tienda_id, p.id, (it->>'pid')::uuid, left(coalesce(it->>'opciones', ''), 160), (x->>'estrellas')::int,
            left(nullif(btrim(coalesce(x->>'comentario', '')), ''), 300), left(nom, 40))
    on conflict (pedido_id, platillo_id, opcion) do nothing;
  end loop;
end $$;

-- Estrellas que ve el menú: { "<platillo>": {prom, n, opciones:[{opcion, prom, n}], recientes:[…]} }
create or replace function public.resenas_menu(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  with t as (select * from public.tiendas where slug = p_slug and activa and resenas_activas
               and public.funcion_on(funciones, 'opiniones')),
  r as (select r.* from public.resenas r join t on t.id = r.tienda_id where not r.oculta)
  select coalesce(json_object_agg(x.platillo_id, json_build_object('prom', x.prom, 'n', x.n, 'opciones', x.opciones, 'recientes', x.recientes)), '{}'::json)
  from (
    select r.platillo_id, round(avg(r.estrellas), 1) as prom, count(*) as n,
      (select coalesce(json_agg(o order by o.prom desc, o.n desc), '[]'::json) from (
         select r2.opcion, round(avg(r2.estrellas), 1) as prom, count(*) as n from r r2
         where r2.platillo_id = r.platillo_id and r2.opcion <> '' group by r2.opcion order by avg(r2.estrellas) desc, count(*) desc limit 5) o) as opciones,
      (select coalesce(json_agg(c order by c.creado desc), '[]'::json) from (
         select r3.estrellas, r3.comentario, r3.opcion, r3.nombre, r3.creado from r r3
         where r3.platillo_id = r.platillo_id and r3.comentario is not null order by r3.creado desc limit 5) c) as recientes
    from r group by r.platillo_id
  ) x;
$$;

-- ---------- 4) Panel de la tienda ----------
create or replace function public.tienda_pedidos(p_tienda uuid, p_filtro text default 'pendientes', p_limite int default 100) returns json
language plpgsql stable security definer set search_path = public as $$
declare tz text; hoy timestamptz;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select coalesce(zona_horaria, 'America/Mexico_City') into tz from public.tiendas where id = p_tienda;
  hoy := (date_trunc('day', now() at time zone tz)) at time zone tz;
  return json_build_object(
    'nuevos', (select count(*) from public.pedidos where tienda_id = p_tienda and codigo is not null and estado = 'nuevo'),
    'sin_leer', (select count(*) from public.pedido_mensajes m join public.pedidos p on p.id = m.pedido_id
                 where p.tienda_id = p_tienda and m.de = 'cliente' and not m.leido),
    'lista', coalesce((select json_agg(x order by x.creado desc) from (
      select p.id, p.codigo, p.estado, p.creado, p.actualizado, p.modo, p.total, p.piezas, p.mesa, p.cliente_nombre, p.cliente_tel, p.colonia,
        (select count(*) from public.pedido_mensajes m where m.pedido_id = p.id and m.de = 'cliente' and not m.leido) as sin_leer,
        (select e.estrellas from public.encuestas e where e.pedido_id = p.id) as estrellas
      from public.pedidos p
      where p.tienda_id = p_tienda and p.codigo is not null
        and case coalesce(p_filtro, 'pendientes')
              when 'pendientes' then p.estado not in ('entregado','cancelado')
              when 'hoy' then p.creado >= hoy
              when 'entregados' then p.estado = 'entregado'
              else p.creado > now() - interval '60 days' end
      order by p.creado desc limit greatest(1, least(coalesce(p_limite, 100), 300))) x), '[]'::json));
end $$;

create or replace function public.tienda_pedido(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.es_miembro(p.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.pedido_mensajes set leido = true where pedido_id = p.id and de = 'cliente' and not leido;
  return json_build_object('id', p.id, 'codigo', p.codigo, 'estado', p.estado, 'creado', p.creado, 'actualizado', p.actualizado,
    'modo', p.modo, 'total', p.total, 'envio', p.envio, 'piezas', p.piezas, 'mesa', p.mesa, 'items', coalesce(p.detalle, '[]'::jsonb),
    'nombre', p.cliente_nombre, 'tel', p.cliente_tel, 'direccion', p.direccion, 'colonia', p.colonia, 'referencia', p.referencia,
    'pago', p.pago, 'notas', p.notas, 'lat', p.lat, 'lng', p.lng,
    'encuesta', (select row_to_json(e) from public.encuestas e where e.pedido_id = p.id),
    'mensajes', coalesce((select json_agg(json_build_object('de', m.de, 'texto', m.texto, 'creado', m.creado, 'leido', m.leido) order by m.creado)
                          from public.pedido_mensajes m where m.pedido_id = p.id), '[]'::json));
end $$;

create or replace function public.tienda_pedido_estado(p_id bigint, p_estado text, p_mensaje text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; txt text := left(btrim(coalesce(p_mensaje, '')), 1000);
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.es_miembro(p.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_estado not in ('nuevo','aceptado','preparando','listo','en_camino','entregado','cancelado') then
    raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.pedidos set estado = p_estado, actualizado = now() where id = p.id;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt); end if;
end $$;

create or replace function public.tienda_pedido_escribir(p_id bigint, p_texto text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; txt text := left(btrim(coalesce(p_texto, '')), 1000);
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.es_miembro(p.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if txt = '' then return; end if;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt);
  update public.pedidos set actualizado = now() where id = p.id;
end $$;

create or replace function public.tienda_opiniones(p_tienda uuid, p_dias int default 90) returns json
language plpgsql stable security definer set search_path = public as $$
declare desde timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_dias, 90), 3650)));
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return json_build_object(
    'resumen', (select json_build_object('n', count(*), 'prom', round(avg(estrellas), 1), 'sabor', round(avg(sabor), 1),
                  'tiempo', round(avg(tiempo), 1), 'atencion', round(avg(atencion), 1),
                  'bajas', count(*) filter (where estrellas <= 2),
                  'estrellas', json_build_array(count(*) filter (where estrellas = 1), count(*) filter (where estrellas = 2),
                     count(*) filter (where estrellas = 3), count(*) filter (where estrellas = 4), count(*) filter (where estrellas = 5)))
                from public.encuestas where tienda_id = p_tienda and creado >= desde),
    'encuestas', coalesce((select json_agg(x order by x.creado desc) from (
        select e.id, e.pedido_id, e.estrellas, e.sabor, e.tiempo, e.atencion, e.comentario, e.creado, p.cliente_nombre as nombre, p.cliente_tel as tel
        from public.encuestas e join public.pedidos p on p.id = e.pedido_id
        where e.tienda_id = p_tienda and e.creado >= desde order by e.creado desc limit 60) x), '[]'::json),
    'productos', coalesce((select json_agg(x order by x.prom desc, x.n desc) from (
        select r.platillo_id, coalesce(pl.nombre->>'es', pl.nombre#>>'{}') as nombre, round(avg(r.estrellas), 1) as prom, count(*) as n
        from public.resenas r join public.platillos pl on pl.id = r.platillo_id
        where r.tienda_id = p_tienda and not r.oculta group by r.platillo_id, pl.nombre) x), '[]'::json),
    'resenas', coalesce((select json_agg(x order by x.creado desc) from (
        select r.id, r.platillo_id, coalesce(pl.nombre->>'es', pl.nombre#>>'{}') as producto, r.opcion, r.estrellas, r.comentario, r.nombre, r.oculta, r.creado
        from public.resenas r join public.platillos pl on pl.id = r.platillo_id
        where r.tienda_id = p_tienda and r.creado >= desde order by r.creado desc limit 80) x), '[]'::json));
end $$;

create or replace function public.tienda_resena_ocultar(p_id bigint, p_oculta boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_tienda uuid;
begin
  select tienda_id into v_tienda from public.resenas where id = p_id;
  if v_tienda is null or not public.es_miembro(v_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.resenas set oculta = coalesce(p_oculta, true) where id = p_id;
end $$;

-- ---------- 5) Permisos ----------
revoke execute on function public.pedido_limpia_items(jsonb) from public, anon, authenticated;
revoke execute on function public.registrar_pedido2(text, text, text, text, jsonb) from public;
revoke execute on function public.pedido_ver(text) from public;
revoke execute on function public.pedido_escribir(text, text) from public;
revoke execute on function public.encuesta_enviar(text, jsonb) from public;
revoke execute on function public.resenas_menu(text) from public;
grant execute on function public.registrar_pedido2(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.pedido_ver(text) to anon, authenticated;
grant execute on function public.pedido_escribir(text, text) to anon, authenticated;
grant execute on function public.encuesta_enviar(text, jsonb) to anon, authenticated;
grant execute on function public.resenas_menu(text) to anon, authenticated;

revoke execute on function public.tienda_pedidos(uuid, text, int) from public, anon;
revoke execute on function public.tienda_pedido(bigint) from public, anon;
revoke execute on function public.tienda_pedido_estado(bigint, text, text) from public, anon;
revoke execute on function public.tienda_pedido_escribir(bigint, text) from public, anon;
revoke execute on function public.tienda_opiniones(uuid, int) from public, anon;
revoke execute on function public.tienda_resena_ocultar(bigint, boolean) from public, anon;
grant execute on function public.tienda_pedidos(uuid, text, int) to authenticated;
grant execute on function public.tienda_pedido(bigint) to authenticated;
grant execute on function public.tienda_pedido_estado(bigint, text, text) to authenticated;
grant execute on function public.tienda_pedido_escribir(bigint, text) to authenticated;
grant execute on function public.tienda_opiniones(uuid, int) to authenticated;
grant execute on function public.tienda_resena_ocultar(bigint, boolean) to authenticated;
