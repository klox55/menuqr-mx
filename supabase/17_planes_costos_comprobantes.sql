-- =====================================================================
-- 17) Planes (Gratis y Pago con 2 meses de prueba), funciones que elige
--     cada tienda, estados propios de pedidos, comprobantes de pago y
--     calculadora de costos.
--
--  * tiendas.plan: {tipo: "prueba"|"gratis"|"pago", prueba_hasta, hasta}.
--    Solo el súper admin lo cambia (mismo trigger que funciones).
--    Al vencer la prueba o el pago, la tienda queda en Gratis sola.
--  * tiendas.preferencias: {off: ["ia", ...]} lo que el dueño decidió no usar.
--  * Una función se usa si: el súper admin no la apagó, el plan la incluye
--    y el dueño no la apagó  → public.tienda_fun(tienda, 'clave').
--  * Plan Gratis: menú con QR, hasta 30 productos, pedidos por WhatsApp y
--    diseño básico con la marca "Hecho con Menú QR".
--
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- ---------- 1) Planes y preferencias ----------
alter table public.tiendas add column if not exists plan jsonb not null
  default jsonb_build_object('tipo', 'prueba', 'prueba_hasta', now() + interval '60 days');
alter table public.tiendas add column if not exists preferencias jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.tiendas add constraint tiendas_plan_chk check (jsonb_typeof(plan) = 'object');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_preferencias_chk
    check (jsonb_typeof(preferencias) = 'object' and pg_column_size(preferencias) < 2000);
exception when duplicate_object then null; end $$;

-- Las tiendas que ya existían reciben sus 2 meses de prueba desde hoy (una sola vez).
update public.tiendas set plan = jsonb_build_object('tipo', 'prueba', 'prueba_hasta', now() + interval '60 days')
 where plan = '{}'::jsonb or plan is null;

-- Solo el súper admin cambia funciones y plan
create or replace function public.proteger_funciones() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not coalesce(public.es_super(), false) then
    if new.funciones is distinct from old.funciones then new.funciones := old.funciones; end if;
    if new.plan is distinct from old.plan then new.plan := old.plan; end if;
  end if;
  return new;
end $$;

create or replace function public.plan_gratis(p jsonb) returns boolean
language sql stable as $$
  select case coalesce(p->>'tipo', 'prueba')
    when 'gratis' then true
    when 'pago' then coalesce((p->>'hasta')::timestamptz < now(), false)
    else coalesce((p->>'prueba_hasta')::timestamptz < now(), false) end
$$;

-- Lo que incluye el plan Gratis (todo lo demás es del plan de Pago)
create or replace function public.plan_incluye(p jsonb, p_clave text) returns boolean
language sql stable as $$ select not public.plan_gratis(p) or p_clave = any(array['pedidos']) $$;

create or replace function public.tienda_fun(t public.tiendas, p_clave text) returns boolean
language sql stable as $$
  select public.funcion_on(t.funciones, p_clave) and public.plan_incluye(t.plan, p_clave)
     and not coalesce(t.preferencias -> 'off' ? p_clave, false)
$$;

-- Plan Gratis: hasta 30 productos
create or replace function public.limite_productos() returns trigger
language plpgsql security definer set search_path = public as $$
declare pl jsonb;
begin
  select plan into pl from public.tiendas where id = new.tienda_id;
  if public.plan_gratis(pl) and (select count(*) from public.platillos where tienda_id = new.tienda_id) >= 30 then
    raise exception 'El plan Gratis permite hasta 30 productos. Pásate al plan de Pago para agregar más.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists limite_productos on public.platillos;
create trigger limite_productos before insert on public.platillos for each row execute function public.limite_productos();

-- ---------- 2) Cobranza (solo súper admin) ----------
create table if not exists public.pagos_plan (
  id        bigint generated always as identity primary key,
  tienda_id uuid not null references public.tiendas(id) on delete cascade,
  monto     numeric(10,2) check (monto >= 0 and monto < 1000000),
  meses     int not null check (meses between 1 and 36),
  nota      text check (char_length(nota) <= 200),
  hasta     timestamptz not null,
  creado    timestamptz not null default now()
);
create index if not exists pagos_plan_tienda_idx on public.pagos_plan (tienda_id, creado desc);
alter table public.pagos_plan enable row level security;
drop policy if exists "super ve pagos" on public.pagos_plan;
create policy "super ve pagos" on public.pagos_plan for select using (public.es_super());

create or replace function public.super_registrar_pago(p_tienda uuid, p_meses int, p_monto numeric, p_nota text default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare pl jsonb; base timestamptz; v_hasta timestamptz;
begin
  if not coalesce(public.es_super(), false) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_meses is null or p_meses not between 1 and 36 then raise exception 'meses_invalidos' using errcode = 'P0001'; end if;
  select plan into pl from public.tiendas where id = p_tienda;
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  base := greatest(now(), case when pl->>'tipo' = 'pago' then coalesce((pl->>'hasta')::timestamptz, now()) else now() end);
  v_hasta := base + make_interval(months => p_meses);
  update public.tiendas set plan = coalesce(pl, '{}'::jsonb) || jsonb_build_object('tipo', 'pago', 'hasta', v_hasta) where id = p_tienda;
  insert into public.pagos_plan (tienda_id, monto, meses, nota, hasta) values (p_tienda, p_monto, p_meses, left(nullif(btrim(coalesce(p_nota, '')), ''), 200), v_hasta);
  return json_build_object('hasta', v_hasta);
end $$;

-- ---------- 3) Pedidos: estados propios y comprobante de pago ----------
alter table public.pedidos drop constraint if exists pedidos_estado_chk;
do $$ begin
  alter table public.pedidos add constraint pedidos_estado_chk2
    check (estado ~ '^(nuevo|aceptado|preparando|listo|en_camino|entregado|cancelado|x_[a-z0-9]{1,10})$');
exception when duplicate_object then null; end $$;
alter table public.pedidos add column if not exists pago_metodo text;
alter table public.pedidos add column if not exists pago_estado text;
alter table public.pedidos add column if not exists comprobante text;
do $$ begin
  alter table public.pedidos add constraint pedidos_pago_estado_chk
    check (pago_estado is null or pago_estado in ('por_confirmar','en_revision','confirmado','rechazado'));
exception when duplicate_object then null; end $$;
alter table public.tiendas drop constraint if exists tiendas_pedido_config_chk;
do $$ begin
  alter table public.tiendas add constraint tiendas_pedido_config_chk2
    check (jsonb_typeof(pedido_config) = 'object' and pg_column_size(pedido_config) < 12000);
exception when duplicate_object then null; end $$;

-- Carpeta privada para las capturas de pago (máx. 3 MB, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- El cliente sube a "<código del pedido>/<archivo>" mientras su pago esté pendiente
create or replace function public.comprobante_puede_subir(p_nombre text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pedidos
    where codigo = split_part(p_nombre, '/', 1) and split_part(p_nombre, '/', 1) ~ '^[A-Za-z0-9]{16,32}$'
      and pago_estado in ('por_confirmar','en_revision','rechazado') and creado > now() - interval '7 days')
$$;
create or replace function public.comprobante_es_miembro(p_nombre text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.es_miembro(tienda_id) from public.pedidos where codigo = split_part(p_nombre, '/', 1)), false)
$$;
drop policy if exists "cliente sube comprobante" on storage.objects;
create policy "cliente sube comprobante" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'comprobantes' and public.comprobante_puede_subir(name));
drop policy if exists "tienda ve comprobantes" on storage.objects;
create policy "tienda ve comprobantes" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and public.comprobante_es_miembro(name));
drop policy if exists "tienda borra comprobantes" on storage.objects;
create policy "tienda borra comprobantes" on storage.objects for delete to authenticated
  using (bucket_id = 'comprobantes' and public.comprobante_es_miembro(name));

-- El cliente avisa que ya subió su captura
create or replace function public.pedido_comprobante(p_codigo text, p_ruta text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if p.pago_estado not in ('por_confirmar','en_revision','rechazado') then raise exception 'no_pendiente' using errcode = 'P0001'; end if;
  if coalesce(p_ruta, '') !~ ('^' || p_codigo || '/[A-Za-z0-9_.-]{1,60}$') then raise exception 'ruta_invalida' using errcode = 'P0001'; end if;
  update public.pedidos set comprobante = p_ruta, pago_estado = 'en_revision', actualizado = now() where id = p.id;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'cliente', '📎 Te mandé el comprobante de pago.');
end $$;

-- La tienda confirma o rechaza el pago
create or replace function public.tienda_pago(p_id bigint, p_ok boolean, p_mensaje text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; txt text := left(btrim(coalesce(p_mensaje, '')), 1000);
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.es_miembro(p.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.pedidos set pago_estado = case when p_ok then 'confirmado' else 'rechazado' end,
         estado = case when p_ok and estado = 'nuevo' then 'aceptado' else estado end, actualizado = now()
   where id = p.id;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt); end if;
end $$;

-- Comprobantes de más de 30 días: el panel los borra de la carpeta y aquí se olvida la ruta
create or replace function public.tienda_comprobantes_viejos(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(comprobante) from (select comprobante from public.pedidos
    where tienda_id = p_tienda and comprobante is not null and creado < now() - interval '30 days' limit 100) x), '[]'::json);
end $$;
create or replace function public.tienda_comprobantes_olvidar(p_tienda uuid, p_rutas text[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.pedidos set comprobante = null where tienda_id = p_tienda and comprobante = any(p_rutas) and creado < now() - interval '30 days';
end $$;

-- ---------- 4) Calculadora de costos ----------
create table if not exists public.insumos (
  id        uuid primary key default gen_random_uuid(),
  tienda_id uuid not null references public.tiendas(id) on delete cascade,
  nombre    text not null check (char_length(nombre) between 1 and 80),
  tipo      text not null default 'insumo' check (tipo in ('insumo','extra')),
  unidad    text not null check (unidad in ('g','kg','ml','l','pieza','m','cm')),
  cantidad  numeric(12,3) not null default 1 check (cantidad > 0),
  costo     numeric(12,2) not null default 0 check (costo >= 0),
  actualizado timestamptz not null default now()
);
create index if not exists insumos_tienda_idx on public.insumos (tienda_id, nombre);
create table if not exists public.recetas (
  id          bigint generated always as identity primary key,
  tienda_id   uuid not null references public.tiendas(id) on delete cascade,
  platillo_id uuid not null references public.platillos(id) on delete cascade,
  insumo_id   uuid not null references public.insumos(id) on delete cascade,
  cantidad    numeric(12,3) not null check (cantidad > 0),
  unidad      text not null check (unidad in ('g','kg','ml','l','pieza','m','cm')),
  unique (platillo_id, insumo_id)
);
create index if not exists recetas_platillo_idx on public.recetas (platillo_id);
create table if not exists public.costos_platillo (
  platillo_id uuid primary key references public.platillos(id) on delete cascade,
  tienda_id   uuid not null references public.tiendas(id) on delete cascade,
  margen      numeric(6,2) check (margen >= 0 and margen < 1000),
  rinde       numeric(10,2) not null default 1 check (rinde > 0)
);
alter table public.insumos enable row level security;
alter table public.recetas enable row level security;
alter table public.costos_platillo enable row level security;
do $$ declare tb text; begin
  foreach tb in array array['insumos','recetas','costos_platillo'] loop
    execute format('drop policy if exists "dueno ve %1$s" on public.%1$I', tb);
    execute format('create policy "dueno ve %1$s" on public.%1$I for select using (public.es_miembro(tienda_id, array[''dueno'']))', tb);
    execute format('drop policy if exists "dueno cambia %1$s" on public.%1$I', tb);
    execute format('create policy "dueno cambia %1$s" on public.%1$I for all using (public.es_miembro(tienda_id, array[''dueno''])) with check (public.es_miembro(tienda_id, array[''dueno'']))', tb);
  end loop;
end $$;
-- La receta solo puede usar productos e insumos de la misma tienda
create or replace function public.receta_misma_tienda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.platillos where id = new.platillo_id and tienda_id = new.tienda_id)
     or (tg_table_name = 'recetas' and not exists (select 1 from public.insumos where id = new.insumo_id and tienda_id = new.tienda_id)) then
    raise exception 'otra_tienda' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists receta_misma_tienda on public.recetas;
create trigger receta_misma_tienda before insert or update on public.recetas for each row execute function public.receta_misma_tienda();
drop trigger if exists costos_misma_tienda on public.costos_platillo;
create trigger costos_misma_tienda before insert or update on public.costos_platillo for each row execute function public.receta_misma_tienda();

-- ---------- 5) Funciones del pedido con planes y preferencias ----------
create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; v_cuenta uuid; d jsonb := coalesce(p_datos, '{}'::jsonb); v_modo text := d->>'modo';
        dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40); v_id bigint;
        num numeric; tx text;
begin
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null or v_modo not in ('domicilio','recoger','mesa') or not public.tienda_fun(t, 'pedidos') then return null; end if;
  if p_codigo is null or p_codigo !~ '^[A-Za-z0-9]{16,32}$' then return null; end if;
  select id into v_id from public.pedidos where codigo = p_codigo;
  if v_id is not null then return json_build_object('codigo', p_codigo, 'id', v_id); end if;   -- doble toque
  if p_token is not null and t.cuentas_activas then v_cuenta := public.cuenta_de_token(p_token); end if;
  if dis is null and v_cuenta is null then return null; end if;
  if (select count(*) from public.pedidos where creado > now() - interval '1 day'
        and ((dis is not null and dispositivo = dis) or (v_cuenta is not null and cuenta_id = v_cuenta))) >= 30 then return null; end if;
  insert into public.pedidos (tienda_id, cuenta_id, dispositivo, modo, total, envio, piezas, mesa, colonia, lat, lng,
                              codigo, estado, detalle, cliente_nombre, cliente_tel, direccion, referencia, pago, notas, pago_metodo, pago_estado)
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
    left(nullif(btrim(coalesce(d->>'notas', '')), ''), 300),
    case when d->>'pago_metodo' in ('efectivo','transferencia','link','tarjeta') then d->>'pago_metodo' end,
    case when d->>'pago_metodo' in ('transferencia','link') and v_modo <> 'mesa' then 'por_confirmar' end)
  returning id into v_id;
  return json_build_object('codigo', p_codigo, 'id', v_id);
end $$;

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
    'chat', public.tienda_fun(t, 'seguimiento'),
    'opiniones', public.tienda_fun(t, 'opiniones'),
    'resenas', public.tienda_fun(t, 'opiniones') and t.resenas_activas,
    'config', coalesce(t.pedido_config, '{}'::jsonb),
    'pago_metodo', p.pago_metodo, 'pago_estado', p.pago_estado, 'comprobante', p.comprobante is not null,
    'pago_info', case when p.pago_metodo in ('transferencia','link') then t.pago end,
    'comprobantes', public.tienda_fun(t, 'pedidos'),
    'encuesta', (select json_build_object('estrellas', e.estrellas) from public.encuestas e where e.pedido_id = p.id),
    'mensajes', coalesce((select json_agg(json_build_object('de', m.de, 'texto', m.texto, 'creado', m.creado) order by m.creado)
                          from public.pedido_mensajes m where m.pedido_id = p.id), '[]'::json));
end $$;

create or replace function public.pedido_escribir(p_codigo text, p_texto text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas; txt text := left(btrim(coalesce(p_texto, '')), 1000);
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  if not public.tienda_fun(t, 'seguimiento') then raise exception 'chat_apagado' using errcode = 'P0001'; end if;
  if txt = '' then return; end if;
  if p.creado < now() - interval '7 days' then raise exception 'pedido_viejo' using errcode = 'P0001'; end if;
  if (select count(*) from public.pedido_mensajes where pedido_id = p.id and de = 'cliente' and creado > now() - interval '1 hour') >= 20 then
    raise exception 'demasiados' using errcode = 'P0001'; end if;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'cliente', txt);
end $$;

create or replace function public.encuesta_enviar(p_codigo text, p_datos jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas; d jsonb := coalesce(p_datos, '{}'::jsonb); x jsonb; it jsonb; i int;
        nom text;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  if not public.tienda_fun(t, 'opiniones') then raise exception 'apagado' using errcode = 'P0001'; end if;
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

create or replace function public.resenas_menu(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  with t as (select * from public.tiendas where slug = p_slug and activa and resenas_activas
               and public.tienda_fun(tiendas, 'opiniones')),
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

create or replace function public.tienda_pedidos(p_tienda uuid, p_filtro text default 'pendientes', p_limite int default 100) returns json
language plpgsql stable security definer set search_path = public as $$
declare tz text; hoy timestamptz;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select coalesce(zona_horaria, 'America/Mexico_City') into tz from public.tiendas where id = p_tienda;
  hoy := (date_trunc('day', now() at time zone tz)) at time zone tz;
  return json_build_object(
    'nuevos', (select count(*) from public.pedidos where tienda_id = p_tienda and codigo is not null and estado = 'nuevo'),
    'pagos', (select count(*) from public.pedidos where tienda_id = p_tienda and pago_estado = 'en_revision'),
    'sin_leer', (select count(*) from public.pedido_mensajes m join public.pedidos p on p.id = m.pedido_id
                 where p.tienda_id = p_tienda and m.de = 'cliente' and not m.leido),
    'lista', coalesce((select json_agg(x order by x.creado desc) from (
      select p.id, p.codigo, p.estado, p.creado, p.actualizado, p.modo, p.total, p.piezas, p.mesa, p.cliente_nombre, p.cliente_tel, p.colonia, p.pago_estado,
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
    'pago', p.pago, 'notas', p.notas, 'pago_metodo', p.pago_metodo, 'pago_estado', p.pago_estado, 'comprobante', p.comprobante, 'lat', p.lat, 'lng', p.lng,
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
  if coalesce(p_estado, '') !~ '^(nuevo|aceptado|preparando|listo|en_camino|entregado|cancelado|x_[a-z0-9]{1,10})$' then
    raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.pedidos set estado = p_estado, actualizado = now() where id = p.id;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt); end if;
end $$;
-- ---------- 6) Permisos ----------
revoke execute on function public.super_registrar_pago(uuid, int, numeric, text) from public, anon;
grant execute on function public.super_registrar_pago(uuid, int, numeric, text) to authenticated;
revoke execute on function public.pedido_comprobante(text, text) from public;
grant execute on function public.pedido_comprobante(text, text) to anon, authenticated;
revoke execute on function public.tienda_pago(bigint, boolean, text) from public, anon;
grant execute on function public.tienda_pago(bigint, boolean, text) to authenticated;
revoke execute on function public.tienda_comprobantes_viejos(uuid) from public, anon;
grant execute on function public.tienda_comprobantes_viejos(uuid) to authenticated;
revoke execute on function public.tienda_comprobantes_olvidar(uuid, text[]) from public, anon;
grant execute on function public.tienda_comprobantes_olvidar(uuid, text[]) to authenticated;
