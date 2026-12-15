-- 24: Códigos de descuento, cartera de cupones, registro de regalo con cuenta, PIN con cuenta regresiva y mascota que conoce al cliente
--  Necesita las migraciones 16 a 23. Se puede correr más de una vez.
--  * PIN: si la cuenta está pausada, cuenta_entrar y cuenta_reiniciar dicen cuántos segundos faltan (para la cuenta regresiva).
--  * codigos_descuento: cada tienda crea sus códigos (envío gratis, % o $), con compra mínima, vigencia, límite total y por cliente.
--    Se usan con registrar_pedido2 (un solo cupón por pedido) y un pedido cancelado devuelve el uso.
--  * cartera: los códigos que el cliente con cuenta ya revisó o usó quedan guardados para elegirlos con un toque.
--  * Los regalos de la tienda (bienvenida, cumpleaños, cortesía) se pueden pedir junto con un pedido en línea.
--  * cuenta_registro_regalo: el registro de "Regístrate y llévate un regalo" queda ligado a la cuenta.
--  * mascota_cliente: cumpleaños, pedido por calificar y último pedido ("¿Lo de siempre?") para la mascota.
--  * Eventos "mascota" y tienda_mascota_stats: qué mensajes de la mascota se ven, se tocan y venden.

-- ---------- 1) PIN pausado: con los segundos que faltan ----------
create or replace function public.cuenta_entrar(p_celular text, p_pin text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare cel text := public.cel_mx(p_celular); c public.cuentas_clientes;
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  select * into c from public.cuentas_clientes where celular = cel for update;
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if c.bloqueada_hasta is not null and c.bloqueada_hasta > now() then
    return json_build_object('error', 'bloqueada', 'segundos', ceil(extract(epoch from c.bloqueada_hasta - now()))::int);
  end if;
  if c.pin_hash <> extensions.crypt(coalesce(p_pin, ''), c.pin_hash) then
    if c.intentos + 1 >= 5 then
      update public.cuentas_clientes set intentos = 0, bloqueada_hasta = now() + interval '15 minutes' where id = c.id;
      -- Importante: un "return" (no un "raise") para que se guarde el intento fallido.
      return json_build_object('error', 'pin_incorrecto', 'quedan', 0, 'segundos', 900);
    end if;
    update public.cuentas_clientes set intentos = c.intentos + 1 where id = c.id;
    return json_build_object('error', 'pin_incorrecto', 'quedan', greatest(0, 4 - c.intentos));
  end if;
  update public.cuentas_clientes set intentos = 0, bloqueada_hasta = null where id = c.id;
  return json_build_object('token', public.cuenta_nueva_sesion(c.id), 'cuenta', public.cuenta_ficha(c.id));
end $$;

-- Crear un PIN nuevo: igual que en la 23 (los pedidos abiertos se quedan), pero si está pausada dice cuánto falta
create or replace function public.cuenta_reiniciar(p_celular text, p_pin text, p_nombre text, p_datos jsonb default null,
                                                   p_acepta_aviso boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
declare cel text := public.cel_mx(p_celular); abiertos bigint[]; res json; nueva uuid; hasta timestamptz;
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  select bloqueada_hasta into hasta from public.cuentas_clientes where celular = cel and bloqueada_hasta > now();
  if hasta is not null then
    return json_build_object('error', 'bloqueada', 'segundos', ceil(extract(epoch from hasta - now()))::int);
  end if;
  select coalesce(array_agg(p.id), '{}') into abiertos
    from public.pedidos p join public.cuentas_clientes c on c.id = p.cuenta_id
   where c.celular = cel and p.estado not in ('entregado', 'cancelado') and p.creado > now() - interval '24 hours';
  delete from public.cuentas_clientes where celular = cel;
  res := public.cuenta_crear(cel, p_pin, p_nombre, p_datos, p_acepta_aviso);
  select id into nueva from public.cuentas_clientes where celular = cel;
  if nueva is not null and cardinality(abiertos) > 0 then
    update public.pedidos set cuenta_id = nueva where id = any (abiertos) and cuenta_id is null;
    res := json_build_object('token', res->>'token', 'cuenta', public.cuenta_ficha(nueva));
  end if;
  return res;
end $$;

-- ---------- 2) Códigos de descuento ----------
create table if not exists public.codigos_descuento (
  id             uuid primary key default gen_random_uuid(),
  tienda_id      uuid not null references public.tiendas(id) on delete cascade,
  codigo         text not null check (codigo ~ '^[A-Z0-9]{3,20}$'),
  tipo           text not null check (tipo in ('envio', 'pct', 'monto')),
  valor          numeric not null default 0 check (valor >= 0 and valor <= 100000),
  minimo         numeric check (minimo is null or (minimo >= 0 and minimo <= 100000)),
  descripcion    text check (descripcion is null or char_length(descripcion) <= 120),
  desde          date,
  hasta          date,
  limite_total   int check (limite_total is null or limite_total between 1 and 1000000),
  limite_cliente int default 1 check (limite_cliente is null or limite_cliente between 1 and 1000),
  solo_cuenta    boolean not null default false,
  activo         boolean not null default true,
  creado         timestamptz not null default now(),
  unique (tienda_id, codigo)
);
alter table public.codigos_descuento enable row level security;   -- solo por las funciones de abajo

create table if not exists public.codigos_usos (
  id          bigint generated always as identity primary key,
  codigo_id   uuid not null references public.codigos_descuento(id) on delete cascade,
  pedido_id   bigint references public.pedidos(id) on delete cascade,
  cuenta_id   uuid references public.cuentas_clientes(id) on delete set null,
  dispositivo text,
  descuento   numeric,
  creado      timestamptz not null default now()
);
create index if not exists codigos_usos_codigo_idx on public.codigos_usos (codigo_id);
create index if not exists codigos_usos_pedido_idx on public.codigos_usos (pedido_id);
alter table public.codigos_usos enable row level security;

create table if not exists public.cartera (
  cuenta_id uuid not null references public.cuentas_clientes(id) on delete cascade,
  codigo_id uuid not null references public.codigos_descuento(id) on delete cascade,
  guardado  timestamptz not null default now(),
  primary key (cuenta_id, codigo_id)
);
alter table public.cartera enable row level security;

alter table public.pedidos add column if not exists cupon text;
alter table public.pedidos add column if not exists descuento numeric;
alter table public.cupones add column if not exists pedido_id bigint references public.pedidos(id) on delete set null;

-- ¿Por qué no se puede usar? (null = sí se puede). La compra mínima la revisa quien sabe el subtotal.
create or replace function public.codigo_motivo(c public.codigos_descuento, p_cuenta uuid, p_dis text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when not c.activo then 'pausado'
    when c.desde is not null and c.desde > public.hoy_mx() then 'aun_no'
    when c.hasta is not null and c.hasta < public.hoy_mx() then 'vencido'
    when c.limite_total is not null and (select count(*) from public.codigos_usos u where u.codigo_id = c.id) >= c.limite_total then 'agotado'
    when c.solo_cuenta and p_cuenta is null then 'solo_cuenta'
    when c.limite_cliente is not null and (p_cuenta is not null or p_dis is not null)
         and (select count(*) from public.codigos_usos u where u.codigo_id = c.id
                and ((p_cuenta is not null and u.cuenta_id = p_cuenta) or (p_dis is not null and u.dispositivo = p_dis))) >= c.limite_cliente then 'ya_usado'
  end;
$$;

create or replace function public.codigo_json(c public.codigos_descuento, p_motivo text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('id', c.id, 'codigo', c.codigo, 'tipo', c.tipo, 'valor', c.valor, 'minimo', c.minimo,
    'descripcion', c.descripcion, 'hasta', c.hasta, 'motivo', p_motivo, 'solo_cuenta', c.solo_cuenta,
    'slug', t.slug, 'tienda', t.nombre)
  from public.tiendas t where t.id = c.tienda_id;
$$;

-- El cliente escribe (o abre de un link) un código: se revisa y, si tiene cuenta, se guarda en su cartera
create or replace function public.codigo_revisar(p_slug text, p_codigo text, p_token text default null, p_dispositivo text default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; c public.codigos_descuento; v uuid; dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
begin
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null or not public.tienda_fun(t, 'promos') then return json_build_object('error', 'no_existe'); end if;
  select * into c from public.codigos_descuento where tienda_id = t.id and codigo = upper(btrim(coalesce(p_codigo, '')));
  if c.id is null then return json_build_object('error', 'no_existe'); end if;
  if p_token is not null and t.cuentas_activas then v := public.cuenta_de_token(p_token); end if;
  if v is not null then insert into public.cartera (cuenta_id, codigo_id) values (v, c.id) on conflict do nothing; end if;
  return public.codigo_json(c, public.codigo_motivo(c, v, dis));
end $$;

-- La cartera del cliente con cuenta (todas las tiendas), con el motivo si ya no se puede usar
create or replace function public.cuenta_cartera(p_token text, p_dispositivo text default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
begin
  if v is null then return null; end if;
  return coalesce((select json_agg(public.codigo_json(c, public.codigo_motivo(c, v, dis)) order by k.guardado desc)
    from public.cartera k join public.codigos_descuento c on c.id = k.codigo_id
    join public.tiendas t on t.id = c.tienda_id and t.activa
   where k.cuenta_id = v and (c.hasta is null or c.hasta >= public.hoy_mx() - 30)), '[]'::json);
end $$;

-- Panel: lista, guardar y borrar (dueño o caja con permiso de promociones)
create or replace function public.tienda_codigos(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'promos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(json_build_object('id', c.id, 'codigo', c.codigo, 'tipo', c.tipo, 'valor', c.valor, 'minimo', c.minimo,
      'descripcion', c.descripcion, 'desde', c.desde, 'hasta', c.hasta, 'limite_total', c.limite_total, 'limite_cliente', c.limite_cliente,
      'solo_cuenta', c.solo_cuenta, 'activo', c.activo, 'creado', c.creado,
      'usos', (select count(*) from public.codigos_usos u where u.codigo_id = c.id),
      'descontado', (select coalesce(sum(u.descuento), 0) from public.codigos_usos u where u.codigo_id = c.id),
      'vendido', (select coalesce(sum(p.total), 0) from public.codigos_usos u join public.pedidos p on p.id = u.pedido_id where u.codigo_id = c.id))
    order by c.activo desc, c.creado desc) from public.codigos_descuento c where c.tienda_id = p_tienda), '[]'::json);
end $$;

create or replace function public.tienda_codigo_guardar(p_tienda uuid, p_id uuid, p_datos jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_datos, '{}'::jsonb); cod text := upper(regexp_replace(coalesce(d->>'codigo', ''), '[^A-Za-z0-9]', '', 'g'));
        tp text := d->>'tipo'; val numeric; mn numeric; r public.codigos_descuento;
        num text := '^[0-9]+(\.[0-9]+)?$';
begin
  if not public.puede(p_tienda, 'promos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if cod !~ '^[A-Z0-9]{3,20}$' then raise exception 'codigo_invalido' using errcode = 'P0001'; end if;
  if tp not in ('envio', 'pct', 'monto') then raise exception 'tipo_invalido' using errcode = 'P0001'; end if;
  val := case when tp = 'envio' then 0 when (d->>'valor') ~ num then (d->>'valor')::numeric end;
  if val is null or (tp = 'pct' and (val < 1 or val > 100)) or (tp = 'monto' and (val <= 0 or val > 100000)) then raise exception 'valor_invalido' using errcode = 'P0001'; end if;
  mn := case when (d->>'minimo') ~ num and (d->>'minimo')::numeric > 0 then least((d->>'minimo')::numeric, 100000) end;
  if p_id is null then
    insert into public.codigos_descuento (tienda_id, codigo, tipo, valor, minimo, descripcion, desde, hasta, limite_total, limite_cliente, solo_cuenta, activo)
    values (p_tienda, cod, tp, val, mn, left(nullif(btrim(coalesce(d->>'descripcion', '')), ''), 120),
      case when (d->>'desde') ~ '^\d{4}-\d{2}-\d{2}$' then (d->>'desde')::date end,
      case when (d->>'hasta') ~ '^\d{4}-\d{2}-\d{2}$' then (d->>'hasta')::date end,
      case when (d->>'limite_total') ~ '^[0-9]{1,7}$' and (d->>'limite_total')::int > 0 then (d->>'limite_total')::int end,
      case when (d->>'limite_cliente') ~ '^[0-9]{1,4}$' and (d->>'limite_cliente')::int > 0 then (d->>'limite_cliente')::int end,
      coalesce((d->>'solo_cuenta')::boolean, false), coalesce((d->>'activo')::boolean, true))
    returning * into r;
  else
    update public.codigos_descuento set codigo = cod, tipo = tp, valor = val, minimo = mn,
      descripcion = left(nullif(btrim(coalesce(d->>'descripcion', '')), ''), 120),
      desde = case when (d->>'desde') ~ '^\d{4}-\d{2}-\d{2}$' then (d->>'desde')::date end,
      hasta = case when (d->>'hasta') ~ '^\d{4}-\d{2}-\d{2}$' then (d->>'hasta')::date end,
      limite_total = case when (d->>'limite_total') ~ '^[0-9]{1,7}$' and (d->>'limite_total')::int > 0 then (d->>'limite_total')::int end,
      limite_cliente = case when (d->>'limite_cliente') ~ '^[0-9]{1,4}$' and (d->>'limite_cliente')::int > 0 then (d->>'limite_cliente')::int end,
      solo_cuenta = coalesce((d->>'solo_cuenta')::boolean, false), activo = coalesce((d->>'activo')::boolean, true)
    where id = p_id and tienda_id = p_tienda returning * into r;
    if r.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  end if;
  return json_build_object('id', r.id, 'codigo', r.codigo);
exception when unique_violation then raise exception 'codigo_repetido' using errcode = 'P0001';
end $$;

create or replace function public.tienda_codigo_borrar(p_tienda uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'promos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from public.codigos_descuento where id = p_id and tienda_id = p_tienda;
end $$;

-- ---------- 3) El pedido con su cupón (uno solo): código de la tienda o regalo del cliente ----------
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'registrar_pedido2_base' and pronamespace = 'public'::regnamespace) then
    alter function public.registrar_pedido2(text, text, text, text, jsonb) rename to registrar_pedido2_base;
  end if;
end $$;
revoke execute on function public.registrar_pedido2_base(text, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare cup jsonb := p_datos->'cupon'; t public.tiendas; v uuid; c public.codigos_descuento; g public.cupones; mot text; res json;
        pid bigint; sub numeric := 0; env numeric := 0; des numeric := 0; cli uuid; num text := '^[0-9]+(\.[0-9]+)?$';
        dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
begin
  if cup is null or jsonb_typeof(cup) <> 'object' or exists (select 1 from public.pedidos where codigo = p_codigo) then
    return public.registrar_pedido2_base(p_slug, p_token, p_dispositivo, p_codigo, p_datos);
  end if;
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null then return null; end if;
  if p_token is not null and t.cuentas_activas then v := public.cuenta_de_token(p_token); end if;
  if (p_datos->>'subtotal') ~ num then sub := least((p_datos->>'subtotal')::numeric, 100000); end if;
  if (p_datos->>'envio_base') ~ num then env := least((p_datos->>'envio_base')::numeric, 10000); end if;
  if cup->>'tipo' = 'codigo' then
    select * into c from public.codigos_descuento where tienda_id = t.id and codigo = upper(btrim(coalesce(cup->>'codigo', ''))) for update;
    if c.id is null or not public.tienda_fun(t, 'promos') then return json_build_object('error', 'cupon_no_existe'); end if;
    mot := public.codigo_motivo(c, v, dis);
    if mot is null and c.minimo is not null and sub < c.minimo then mot := 'minimo'; end if;
    if mot is null and c.tipo = 'envio' and coalesce(p_datos->>'modo', '') <> 'domicilio' then mot := 'solo_domicilio'; end if;
    if mot is not null then return json_build_object('error', 'cupon_' || mot); end if;
    des := case c.tipo when 'pct' then round(sub * least(c.valor, 100) / 100, 2) when 'monto' then least(c.valor, sub) else env end;
  elsif cup->>'tipo' = 'regalo' then
    if v is null then return json_build_object('error', 'cupon_solo_cuenta'); end if;
    cli := public.cliente_de_cuenta(t.id, v);
    select * into g from public.cupones where cliente_id = cli and codigo = cup->>'codigo' and canjeado_en is null
       and (vence is null or vence >= public.hoy_mx()) for update;
    if g.id is null then return json_build_object('error', 'cupon_regalo'); end if;
  end if;
  res := public.registrar_pedido2_base(p_slug, p_token, p_dispositivo, p_codigo, p_datos);
  if res is null or (res->>'id') is null then return res; end if;
  pid := (res->>'id')::bigint;
  if c.id is not null then
    insert into public.codigos_usos (codigo_id, pedido_id, cuenta_id, dispositivo, descuento) values (c.id, pid, v, dis, des);
    update public.pedidos set cupon = c.codigo, descuento = des where id = pid;
    if v is not null then insert into public.cartera (cuenta_id, codigo_id) values (v, c.id) on conflict do nothing; end if;
  elsif g.id is not null then
    update public.cupones set canjeado_en = now(), pedido_id = pid where id = g.id;
    update public.pedidos set cupon = '🎁 ' || g.codigo, descuento = 0 where id = pid;
  end if;
  return res;
end $$;

-- Un pedido cancelado devuelve el uso del código y el regalo
create or replace function public.pedido_cupon_devuelve() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'cancelado' and old.estado is distinct from 'cancelado' then
    delete from public.codigos_usos where pedido_id = new.id;
    update public.cupones set canjeado_en = null, pedido_id = null where pedido_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists pedido_cupon_devuelve on public.pedidos;
create trigger pedido_cupon_devuelve after update of estado on public.pedidos for each row execute function public.pedido_cupon_devuelve();

-- El cupón se ve en el seguimiento del cliente y en el detalle del panel
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'pedido_ver_base' and pronamespace = 'public'::regnamespace) then
    alter function public.pedido_ver(text) rename to pedido_ver_base;
  end if;
  if not exists (select 1 from pg_proc where proname = 'tienda_pedido_base' and pronamespace = 'public'::regnamespace) then
    alter function public.tienda_pedido(bigint) rename to tienda_pedido_base;
  end if;
end $$;
revoke execute on function public.pedido_ver_base(text) from public, anon, authenticated;
revoke execute on function public.tienda_pedido_base(bigint) from public, anon, authenticated;

create or replace function public.pedido_ver(p_codigo text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.pedido_ver_base(p_codigo);
begin
  if r is null or (r->>'id') is null then return r; end if;
  return (r::jsonb || (select jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento) from public.pedidos p where p.codigo = p_codigo))::json;
end $$;

create or replace function public.tienda_pedido(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.tienda_pedido_base(p_id);
begin
  if r is null then return r; end if;
  return (r::jsonb || (select jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento) from public.pedidos p where p.id = p_id))::json;
end $$;

-- ---------- 4) "Regístrate y llévate un regalo" con la cuenta del cliente ----------
create or replace function public.cuenta_registro_regalo(p_token text, p_slug text, p_dia int, p_mes int, p_acepta_promos boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); t public.tiendas; a public.cuentas_clientes; cid uuid; cli public.clientes; cup public.cupones; habia boolean;
begin
  if v is null then raise exception 'sesion_vencida' using errcode = 'P0001'; end if;
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null or coalesce(btrim(t.regalo_bienvenida), '') = '' then raise exception 'registro_no_disponible' using errcode = 'P0001'; end if;
  if p_mes is null or p_mes not between 1 and 12 or p_dia is null or p_dia < 1
     or p_dia > extract(day from (make_date(2000, p_mes, 1) + interval '1 month - 1 day')) then
    raise exception 'fecha_invalida' using errcode = 'P0001';
  end if;
  select * into a from public.cuentas_clientes where id = v;
  habia := exists (select 1 from public.clientes where tienda_id = t.id and (cuenta_id = v or celular = a.celular));
  cid := public.cliente_de_cuenta(t.id, v);   -- lo crea con su regalo de bienvenida si no existía
  if cid is null then raise exception 'registro_no_disponible' using errcode = 'P0001'; end if;
  update public.clientes set cumple_dia = coalesce(cumple_dia, p_dia), cumple_mes = coalesce(cumple_mes, p_mes),
         acepta_promos = acepta_promos or coalesce(p_acepta_promos, false)
   where id = cid returning * into cli;
  if coalesce(p_acepta_promos, false) then
    insert into public.consentimientos (tienda_id, cliente_id, tipo, aceptado, version) values (t.id, cid, 'promos_whatsapp', true, t.aviso_version);
  end if;
  select * into cup from public.cupones where cliente_id = cid and tipo = 'bienvenida' order by creado desc limit 1;
  return json_build_object('nuevo', not habia, 'nombre', cli.nombre, 'tarjeta', cli.codigo,
    'regalo', cup.descripcion, 'cupon', cup.codigo, 'vence', cup.vence, 'canjeado', cup.canjeado_en is not null);
end $$;

-- ---------- 5) Lo que la mascota sabe del cliente con cuenta ----------
create or replace function public.mascota_cliente(p_token text, p_slug text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); t public.tiendas; a public.cuentas_clientes; cli public.clientes; u public.pedidos; hoy date := public.hoy_mx();
begin
  if v is null then return null; end if;
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null then return null; end if;
  select * into a from public.cuentas_clientes where id = v;
  select * into cli from public.clientes where tienda_id = t.id and (cuenta_id = v or celular = a.celular) order by coalesce(cuenta_id = v, false) desc limit 1;
  select * into u from public.pedidos where tienda_id = t.id and cuenta_id = v and estado <> 'cancelado' and codigo is not null order by creado desc limit 1;
  return json_build_object(
    'cumple', cli.id is not null and cli.cumple_dia = extract(day from hoy)::int and cli.cumple_mes = extract(month from hoy)::int,
    'regalo_cumple', (select json_build_object('descripcion', x.descripcion, 'codigo', x.codigo) from public.cupones x
                       where x.cliente_id = cli.id and x.tipo = 'cumple' and x.canjeado_en is null and (x.vence is null or x.vence >= hoy) order by x.creado desc limit 1),
    'calificar', case when u.id is not null and public.tienda_fun(t, 'opiniones') and (u.estado = 'entregado' or u.creado < now() - interval '2 hours')
                       and u.creado > now() - interval '7 days' and not exists (select 1 from public.encuestas e where e.pedido_id = u.id)
                      then json_build_object('id', u.id, 'codigo', u.codigo) end,
    'ultimo', case when u.id is not null then json_build_object('id', u.id, 'items', coalesce(u.detalle, '[]'::jsonb)) end);
end $$;

-- ---------- 6) Estadísticas de la mascota ----------
alter table public.eventos drop constraint if exists eventos_tipo_check;
alter table public.eventos add constraint eventos_tipo_check check (tipo in ('visita','agregar','agregar_paquete','pedido','registro','foto','mascota'));

create or replace function public.registrar_evento(p_slug text, p_tipo text, p_ref uuid default null, p_valor numeric default null,
                                                   p_meta jsonb default null, p_sesion text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_tienda uuid;
begin
  select id into v_tienda from public.tiendas where slug = p_slug and activa;
  if v_tienda is null or p_tipo not in ('visita','agregar','agregar_paquete','pedido','registro','foto','mascota') then return; end if;
  -- freno simple contra abusos: máximo 300 eventos por sesión al día
  if p_sesion is not null and (select count(*) from public.eventos where sesion = left(p_sesion, 40)
        and creado > now() - interval '1 day') > 300 then return; end if;
  insert into public.eventos (tienda_id, tipo, ref, valor, meta, sesion)
  values (v_tienda, p_tipo, p_ref, case when p_valor between 0 and 100000 then p_valor end,
          case when p_meta is not null and pg_column_size(p_meta) < 500 then p_meta end, left(p_sesion, 40));
end $$;

-- Por tipo de mensaje: cuántas veces se vio, cuántas lo tocaron y las ventas que salieron de ahí
create or replace function public.tienda_mascota_stats(p_tienda uuid, p_dias int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'stats') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(x order by x.vistos desc) from (
    select coalesce(meta->>'k', 'otro') as k,
           count(*) filter (where meta->>'a' = 'ver') as vistos,
           count(*) filter (where meta->>'a' = 'toque') as toques,
           count(*) filter (where meta->>'a' = 'venta') as ventas,
           coalesce(sum(valor) filter (where meta->>'a' = 'venta'), 0) as monto
      from public.eventos
     where tienda_id = p_tienda and tipo = 'mascota' and creado > now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 365)))
     group by 1) x), '[]'::json);
end $$;

-- ---------- 7) Permisos ----------
revoke execute on function public.codigo_motivo(public.codigos_descuento, uuid, text) from public, anon, authenticated;
revoke execute on function public.codigo_json(public.codigos_descuento, text) from public, anon, authenticated;
revoke execute on function public.pedido_cupon_devuelve() from public, anon, authenticated;
revoke execute on function public.cuenta_entrar(text, text) from public;
revoke execute on function public.cuenta_reiniciar(text, text, text, jsonb, boolean) from public;
revoke execute on function public.codigo_revisar(text, text, text, text) from public;
revoke execute on function public.cuenta_cartera(text, text) from public;
revoke execute on function public.registrar_pedido2(text, text, text, text, jsonb) from public;
revoke execute on function public.pedido_ver(text) from public;
revoke execute on function public.cuenta_registro_regalo(text, text, int, int, boolean) from public;
revoke execute on function public.mascota_cliente(text, text) from public;
revoke execute on function public.registrar_evento(text, text, uuid, numeric, jsonb, text) from public;
revoke execute on function public.tienda_pedido(bigint) from public, anon;
revoke execute on function public.tienda_codigos(uuid) from public, anon;
revoke execute on function public.tienda_codigo_guardar(uuid, uuid, jsonb) from public, anon;
revoke execute on function public.tienda_codigo_borrar(uuid, uuid) from public, anon;
revoke execute on function public.tienda_mascota_stats(uuid, int) from public, anon;
grant execute on function public.cuenta_entrar(text, text) to anon, authenticated;
grant execute on function public.cuenta_reiniciar(text, text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.codigo_revisar(text, text, text, text) to anon, authenticated;
grant execute on function public.cuenta_cartera(text, text) to anon, authenticated;
grant execute on function public.registrar_pedido2(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.pedido_ver(text) to anon, authenticated;
grant execute on function public.cuenta_registro_regalo(text, text, int, int, boolean) to anon, authenticated;
grant execute on function public.mascota_cliente(text, text) to anon, authenticated;
grant execute on function public.registrar_evento(text, text, uuid, numeric, jsonb, text) to anon, authenticated;
grant execute on function public.tienda_pedido(bigint) to authenticated;
grant execute on function public.tienda_codigos(uuid) to authenticated;
grant execute on function public.tienda_codigo_guardar(uuid, uuid, jsonb) to authenticated;
grant execute on function public.tienda_codigo_borrar(uuid, uuid) to authenticated;
grant execute on function public.tienda_mascota_stats(uuid, int) to authenticated;
