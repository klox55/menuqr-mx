-- =====================================================================
-- 15) Cuentas de clientes (celular + PIN) y registro de pedidos
--
--  * cuentas_clientes: cuenta opcional del cliente, válida en todas las
--    tiendas. Entra con su celular y un PIN de 4 números. Guarda nombre,
--    dirección y el pin de su ubicación para no volver a escribirlos.
--  * pedidos: cada vez que alguien toca "Enviar pedido por WhatsApp" se
--    guarda un renglón. Con cuenta: queda ligado al cliente (y a su ubicación).
--    Sin cuenta (anónimo): solo un identificador al azar del teléfono, para
--    contar cuántos teléfonos repiten, sin nombre, celular ni ubicación exacta.
--  * El cliente nunca toca las tablas: todo pasa por funciones. El PIN se
--    guarda cifrado (bcrypt) y la sesión es un código largo al azar que solo
--    se guarda cifrado (sha256). 5 PIN equivocados bloquean la cuenta 15 min.
--  * Tiendas (panel → Clientes): ven quién les pide seguido, cuántas veces y a dónde.
--  * Súper panel: pedidos por tienda y clientes que más piden en toda la plataforma.
--
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- Cada tienda decide si ofrece cuentas a sus clientes (panel → Mi tienda → Formas de entrega).
-- Si las apaga, el menú no muestra "Entrar / Crear cuenta" y sus pedidos se guardan como anónimos.
alter table public.tiendas add column if not exists cuentas_activas boolean not null default true;

create table if not exists public.cuentas_clientes (
  id              uuid primary key default gen_random_uuid(),
  celular         text not null unique check (celular ~ '^52[0-9]{10}$'),
  nombre          text not null check (char_length(nombre) between 1 and 60),
  pin_hash        text not null,
  datos           jsonb not null default '{}'::jsonb,   -- {calle, colonia, ref, ubi:{lat,lng}}
  acepta_aviso_en timestamptz not null default now(),
  intentos        smallint not null default 0,
  bloqueada_hasta timestamptz,
  creado          timestamptz not null default now(),
  actualizado     timestamptz not null default now()
);

create table if not exists public.cuentas_sesiones (
  token_hash text primary key,
  cuenta_id  uuid not null references public.cuentas_clientes(id) on delete cascade,
  creado     timestamptz not null default now(),
  usado      timestamptz not null default now()
);
create index if not exists cuentas_sesiones_cuenta_idx on public.cuentas_sesiones (cuenta_id);

create table if not exists public.pedidos (
  id          bigint generated always as identity primary key,
  tienda_id   uuid not null references public.tiendas(id) on delete cascade,
  cuenta_id   uuid references public.cuentas_clientes(id) on delete set null,
  dispositivo text check (char_length(dispositivo) <= 40),  -- identificador al azar del teléfono (anónimo)
  modo        text not null check (modo in ('domicilio','recoger','mesa')),
  total       numeric(10,2),
  envio       numeric(10,2),
  piezas      int,
  mesa        int,
  colonia     text check (char_length(colonia) <= 60),
  lat         numeric(9,6),     -- solo con cuenta
  lng         numeric(9,6),
  creado      timestamptz not null default now()
);
create index if not exists pedidos_tienda_fecha_idx on public.pedidos (tienda_id, creado);
create index if not exists pedidos_cuenta_idx on public.pedidos (cuenta_id);
create index if not exists pedidos_dispositivo_idx on public.pedidos (dispositivo, creado);

alter table public.cuentas_clientes enable row level security;
alter table public.cuentas_sesiones enable row level security;
alter table public.pedidos enable row level security;
revoke all on table public.cuentas_clientes, public.cuentas_sesiones, public.pedidos from anon, authenticated;

-- ---------- Ayudantes (privados) ----------
create or replace function public.cel_mx(p text) returns text
language plpgsql immutable set search_path = public as $$
declare d text := regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g');
begin
  if length(d) = 10 then return '52' || d; end if;
  if length(d) = 12 and left(d, 2) = '52' then return d; end if;
  if length(d) = 13 and left(d, 3) = '521' then return '52' || right(d, 10); end if;
  return null;
end $$;

create or replace function public.cuenta_de_token(p_token text) returns uuid
language sql volatile security definer set search_path = public, extensions as $$
  update public.cuentas_sesiones set usado = now()
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  returning cuenta_id;
$$;

create or replace function public.cuenta_nueva_sesion(p_cuenta uuid) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare tok text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into public.cuentas_sesiones (token_hash, cuenta_id) values (encode(extensions.digest(tok, 'sha256'), 'hex'), p_cuenta);
  -- máximo 10 teléfonos con sesión abierta por cuenta
  delete from public.cuentas_sesiones where cuenta_id = p_cuenta and token_hash not in
    (select token_hash from public.cuentas_sesiones where cuenta_id = p_cuenta order by usado desc limit 10);
  return tok;
end $$;

-- Limpia lo que el cliente manda como "datos": solo campos conocidos y cortos.
-- {calle, colonia, ref, ubi:{lat,lng}, direcciones:[hasta 3 direcciones anteriores con esos mismos campos]}
create or replace function public.cuenta_limpia_dir(d jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb := '{}'::jsonb; k text; lat numeric; lng numeric;
begin
  if d is null or jsonb_typeof(d) <> 'object' then return r; end if;
  foreach k in array array['calle','colonia','ref'] loop
    if jsonb_typeof(d -> k) = 'string' and btrim(d ->> k) <> '' then r := r || jsonb_build_object(k, left(btrim(d ->> k), 120)); end if;
  end loop;
  begin
    lat := (d -> 'ubi' ->> 'lat')::numeric; lng := (d -> 'ubi' ->> 'lng')::numeric;
    if lat between -90 and 90 and lng between -180 and 180 then
      r := r || jsonb_build_object('ubi', jsonb_build_object('lat', round(lat, 6), 'lng', round(lng, 6)));
    end if;
  exception when others then null; end;
  return r;
end $$;

create or replace function public.cuenta_limpia_datos(d jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb := public.cuenta_limpia_dir(d); lista jsonb := '[]'::jsonb; x jsonb; i int := 0;
begin
  if d is not null and jsonb_typeof(d -> 'direcciones') = 'array' then
    for x in select * from jsonb_array_elements(d -> 'direcciones') loop
      exit when i >= 3;
      x := public.cuenta_limpia_dir(x);
      if x ? 'calle' then lista := lista || jsonb_build_array(x); i := i + 1; end if;
    end loop;
    if i > 0 then r := r || jsonb_build_object('direcciones', lista); end if;
  end if;
  return r;
end $$;

create or replace function public.cuenta_ficha(p_cuenta uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('nombre', c.nombre, 'celular', c.celular, 'datos', c.datos,
    'pedidos', (select count(*) from public.pedidos p where p.cuenta_id = c.id),
    'tiendas', coalesce((select json_agg(x order by x.ultimo desc) from (
        select t.nombre, t.slug, count(*) as pedidos, max(p.creado) as ultimo
        from public.pedidos p join public.tiendas t on t.id = p.tienda_id
        where p.cuenta_id = c.id group by t.nombre, t.slug) x), '[]'::json))
  from public.cuentas_clientes c where c.id = p_cuenta;
$$;

revoke execute on function public.cuenta_de_token(text) from public, anon, authenticated;
revoke execute on function public.cuenta_nueva_sesion(uuid) from public, anon, authenticated;
revoke execute on function public.cuenta_ficha(uuid) from public, anon, authenticated;

-- ---------- Lo que usa el menú (público) ----------
create or replace function public.cuenta_crear(p_celular text, p_pin text, p_nombre text, p_datos jsonb default null,
                                               p_acepta_aviso boolean default false) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare cel text := public.cel_mx(p_celular); nom text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')); c public.cuentas_clientes;
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then raise exception 'pin_invalido' using errcode = 'P0001'; end if;
  if p_pin ~ '^(\d)\1{3}$' or p_pin in ('1234','4321','0123','9876') then raise exception 'pin_facil' using errcode = 'P0001'; end if;
  if char_length(nom) not between 1 and 60 then raise exception 'nombre_invalido' using errcode = 'P0001'; end if;
  if not coalesce(p_acepta_aviso, false) then raise exception 'falta_aviso' using errcode = 'P0001'; end if;
  if exists (select 1 from public.cuentas_clientes where celular = cel) then raise exception 'ya_existe' using errcode = 'P0001'; end if;
  insert into public.cuentas_clientes (celular, nombre, pin_hash, datos)
  values (cel, nom, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), public.cuenta_limpia_datos(p_datos))
  returning * into c;
  return json_build_object('token', public.cuenta_nueva_sesion(c.id), 'cuenta', public.cuenta_ficha(c.id));
end $$;

create or replace function public.cuenta_entrar(p_celular text, p_pin text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare cel text := public.cel_mx(p_celular); c public.cuentas_clientes;
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  select * into c from public.cuentas_clientes where celular = cel for update;
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if c.bloqueada_hasta is not null and c.bloqueada_hasta > now() then raise exception 'bloqueada' using errcode = 'P0001'; end if;
  if c.pin_hash <> extensions.crypt(coalesce(p_pin, ''), c.pin_hash) then
    if c.intentos + 1 >= 5 then
      update public.cuentas_clientes set intentos = 0, bloqueada_hasta = now() + interval '15 minutes' where id = c.id;
    else
      update public.cuentas_clientes set intentos = c.intentos + 1 where id = c.id;
    end if;
    -- Importante: este "return" deja guardado el intento fallido (un "raise" lo desharía).
    return json_build_object('error', 'pin_incorrecto', 'quedan', greatest(0, 4 - c.intentos));
  end if;
  update public.cuentas_clientes set intentos = 0, bloqueada_hasta = null where id = c.id;
  return json_build_object('token', public.cuenta_nueva_sesion(c.id), 'cuenta', public.cuenta_ficha(c.id));
end $$;

-- Olvidé mi PIN: como no hay SMS para confirmar, se borra la cuenta vieja
-- (sus pedidos pasan a "anónimos" para las tiendas) y se crea una nueva vacía.
-- Así nadie puede ver los datos de otra persona con solo saber su celular.
create or replace function public.cuenta_reiniciar(p_celular text, p_pin text, p_nombre text, p_datos jsonb default null,
                                                   p_acepta_aviso boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
declare cel text := public.cel_mx(p_celular);
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  if exists (select 1 from public.cuentas_clientes where celular = cel and bloqueada_hasta > now()) then
    raise exception 'bloqueada' using errcode = 'P0001';
  end if;
  delete from public.cuentas_clientes where celular = cel;
  return public.cuenta_crear(cel, p_pin, p_nombre, p_datos, p_acepta_aviso);
end $$;

create or replace function public.cuenta_yo(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token);
begin
  if v is null then return null; end if;
  return public.cuenta_ficha(v);
end $$;

create or replace function public.cuenta_guardar(p_token text, p_nombre text, p_datos jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); nom text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
begin
  if v is null then raise exception 'sesion_vencida' using errcode = 'P0001'; end if;
  update public.cuentas_clientes set
    nombre = case when char_length(nom) between 1 and 60 then nom else nombre end,
    datos = case when p_datos is null then datos else public.cuenta_limpia_datos(p_datos) end,
    actualizado = now()
  where id = v;
  return public.cuenta_ficha(v);
end $$;

create or replace function public.cuenta_salir(p_token text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  delete from public.cuentas_sesiones where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- Derecho de cancelación: borra la cuenta y sus datos. Los pedidos quedan como anónimos.
create or replace function public.cuenta_borrar(p_token text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token);
begin
  if v is null then raise exception 'sesion_vencida' using errcode = 'P0001'; end if;
  delete from public.cuentas_clientes where id = v;
end $$;

-- Se llama al tocar "Enviar pedido por WhatsApp".
create or replace function public.registrar_pedido(p_slug text, p_token text, p_dispositivo text, p_modo text,
  p_total numeric, p_envio numeric, p_piezas int, p_mesa int, p_colonia text, p_lat numeric, p_lng numeric) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_tienda uuid; v_ctas boolean; v_cuenta uuid; dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
begin
  select id, cuentas_activas into v_tienda, v_ctas from public.tiendas where slug = p_slug and activa;
  if v_tienda is null or p_modo not in ('domicilio','recoger','mesa') then return; end if;
  if p_token is not null and v_ctas then v_cuenta := public.cuenta_de_token(p_token); end if;
  -- freno contra abusos: máximo 30 pedidos por teléfono (o cuenta) al día
  if (select count(*) from public.pedidos where creado > now() - interval '1 day'
        and ((dis is not null and dispositivo = dis) or (v_cuenta is not null and cuenta_id = v_cuenta))) >= 30 then return; end if;
  if dis is null and v_cuenta is null then return; end if;
  insert into public.pedidos (tienda_id, cuenta_id, dispositivo, modo, total, envio, piezas, mesa, colonia, lat, lng)
  values (v_tienda, v_cuenta, dis, p_modo,
    case when p_total between 0 and 100000 then round(p_total, 2) end,
    case when p_envio between 0 and 10000 then round(p_envio, 2) end,
    case when p_piezas between 0 and 1000 then p_piezas end,
    case when p_mesa between 0 and 9999 then p_mesa end,
    case when p_modo = 'domicilio' then left(nullif(btrim(coalesce(p_colonia, '')), ''), 60) end,
    case when v_cuenta is not null and p_modo = 'domicilio' and p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lat, 6) end,
    case when v_cuenta is not null and p_modo = 'domicilio' and p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lng, 6) end);
end $$;

revoke execute on function public.cuenta_crear(text, text, text, jsonb, boolean) from public;
revoke execute on function public.cuenta_entrar(text, text) from public;
revoke execute on function public.cuenta_reiniciar(text, text, text, jsonb, boolean) from public;
revoke execute on function public.cuenta_yo(text) from public;
revoke execute on function public.cuenta_guardar(text, text, jsonb) from public;
revoke execute on function public.cuenta_salir(text) from public;
revoke execute on function public.cuenta_borrar(text) from public;
revoke execute on function public.registrar_pedido(text, text, text, text, numeric, numeric, int, int, text, numeric, numeric) from public;
grant execute on function public.cuenta_crear(text, text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.cuenta_entrar(text, text) to anon, authenticated;
grant execute on function public.cuenta_reiniciar(text, text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.cuenta_yo(text) to anon, authenticated;
grant execute on function public.cuenta_guardar(text, text, jsonb) to anon, authenticated;
grant execute on function public.cuenta_salir(text) to anon, authenticated;
grant execute on function public.cuenta_borrar(text) to anon, authenticated;
grant execute on function public.registrar_pedido(text, text, text, text, numeric, numeric, int, int, text, numeric, numeric) to anon, authenticated;

-- ---------- Panel de la tienda: clientes que piden seguido ----------
create or replace function public.clientes_pedidos(p_tienda uuid, p_dias int default 90) returns json
language plpgsql stable security definer set search_path = public as $$
declare desde timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_dias, 90), 3650)));
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return (
    with p as (select * from public.pedidos where tienda_id = p_tienda and creado >= desde),
    anon as (select dispositivo, count(*) n from p where cuenta_id is null and dispositivo is not null group by dispositivo),
    cli as (
      select c.id, c.nombre, c.celular, count(*) as pedidos, sum(p.total) as total, min(p.creado) as primero, max(p.creado) as ultimo,
        (array_agg(p.colonia order by p.creado desc) filter (where p.colonia is not null))[1] as colonia,
        (array_agg(json_build_object('lat', p.lat, 'lng', p.lng) order by p.creado desc) filter (where p.lat is not null))[1] as ubi,
        (array_agg(p.modo order by p.creado desc))[1] as modo,
        (select json_build_object('tarjeta', true, 'visitas', (select count(*) from public.visitas v where v.cliente_id = k.id))
           from public.clientes k where k.tienda_id = p_tienda and k.celular = c.celular) as regalos
      from p join public.cuentas_clientes c on c.id = p.cuenta_id
      group by c.id, c.nombre, c.celular)
    select json_build_object(
      'dias', greatest(1, least(coalesce(p_dias, 90), 3650)),
      'pedidos', (select count(*) from p),
      'con_cuenta', (select count(*) from p where cuenta_id is not null),
      'anonimos', (select count(*) from p where cuenta_id is null),
      'clientes_cuenta', (select count(*) from cli),
      'repiten_cuenta', (select count(*) from cli where pedidos >= 2),
      'telefonos_anonimos', (select count(*) from anon),
      'repiten_anonimos', (select count(*) from anon where n >= 2),
      'colonias', coalesce((select json_agg(x) from (select colonia, count(*) as n from p where colonia is not null
                    group by colonia order by count(*) desc limit 8) x), '[]'::json),
      'lista', coalesce((select json_agg(cli order by cli.pedidos desc, cli.ultimo desc) from cli), '[]'::json))
  );
end $$;
revoke execute on function public.clientes_pedidos(uuid, int) from public, anon;
grant execute on function public.clientes_pedidos(uuid, int) to authenticated;

-- ---------- Súper panel ----------
create or replace function public.super_clientes(p_dias int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare desde timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 3650)));
begin
  if not public.es_super() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return json_build_object(
    'dias', greatest(1, least(coalesce(p_dias, 30), 3650)),
    'cuentas', (select count(*) from public.cuentas_clientes),
    'cuentas_nuevas', (select count(*) from public.cuentas_clientes where creado >= desde),
    'pedidos', (select count(*) from public.pedidos where creado >= desde),
    'con_cuenta', (select count(*) from public.pedidos where creado >= desde and cuenta_id is not null),
    'tiendas', coalesce((select json_agg(x order by x.pedidos desc) from (
        select t.nombre, t.slug, count(*) as pedidos,
          count(*) filter (where p.cuenta_id is not null) as con_cuenta,
          count(distinct p.cuenta_id) as clientes,
          count(distinct coalesce(p.cuenta_id::text, p.dispositivo)) as telefonos,
          sum(p.total) as total
        from public.pedidos p join public.tiendas t on t.id = p.tienda_id
        where p.creado >= desde group by t.nombre, t.slug) x), '[]'::json),
    'top', coalesce((select json_agg(x order by x.pedidos desc, x.ultimo desc) from (
        select c.nombre, c.celular, count(*) as pedidos, sum(p.total) as total, max(p.creado) as ultimo,
          string_agg(distinct t.nombre, ', ') as tiendas
        from public.pedidos p join public.cuentas_clientes c on c.id = p.cuenta_id join public.tiendas t on t.id = p.tienda_id
        where p.creado >= desde group by c.id, c.nombre, c.celular order by count(*) desc limit 50) x), '[]'::json));
end $$;
revoke execute on function public.super_clientes(int) from public, anon;
grant execute on function public.super_clientes(int) to authenticated;
