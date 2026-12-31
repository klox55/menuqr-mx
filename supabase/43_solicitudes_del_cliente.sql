-- 43: El cliente pide cancelar su pedido o cambiar su forma de pago (2.3.0)
--  Se puede correr más de una vez. No cambia pedidos ni tiendas que ya existen: las dos funciones nacen apagadas.
--  * pedido_solicitudes: lo que pidió el cliente, qué le contestó la tienda y cuándo.
--  * pedidos.devolucion: si se canceló un pedido ya pagado, falta devolver el dinero (pendiente, hecha o no_aplica).
--  * Reglas en tiendas.pedido_config.sol: { cancela_hasta: aceptar|preparar|listo, cancela_solo, pago_solo }
create table if not exists public.pedido_solicitudes (
  id        bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos(id) on delete cascade,
  tipo      text not null check (tipo in ('cancelar', 'pago')),
  estado    text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada', 'retirada', 'cerrada')),
  motivo    text check (char_length(motivo) <= 300),
  metodo    text check (metodo in ('efectivo', 'transferencia', 'tarjeta', 'link')),
  antes     text,
  paga_con  numeric(10,2),
  respuesta text check (char_length(respuesta) <= 1000),
  creado    timestamptz not null default now(),
  resuelto  timestamptz
);
create index if not exists pedido_solicitudes_pedido_idx on public.pedido_solicitudes (pedido_id, creado desc);
create unique index if not exists pedido_solicitudes_una_idx on public.pedido_solicitudes (pedido_id, tipo) where estado = 'pendiente';
alter table public.pedido_solicitudes enable row level security;
revoke all on public.pedido_solicitudes from anon, authenticated;

alter table public.pedidos add column if not exists devolucion text;
do $$ begin
  alter table public.pedidos add constraint pedidos_devolucion_chk check (devolucion is null or devolucion in ('pendiente', 'hecha', 'no_aplica'));
exception when duplicate_object then null; end $$;
create index if not exists pedidos_devolucion_idx on public.pedidos (tienda_id) where devolucion = 'pendiente';

/* ---------- Reglas ---------- */
-- Nacen apagadas: la tienda las prende (preferencias.on) y el súper panel las puede quitar (funciones)
create or replace function public.pide_on(t public.tiendas, p_clave text) returns boolean language sql stable set search_path = public as $$
  select public.tienda_fun(t, p_clave) and coalesce(t.preferencias->'on' ? p_clave, false)
$$;
-- Formas de pago que la tienda acepta (igual que en el menú)
create or replace function public.metodos_pago(t public.tiendas) returns text[] language sql stable set search_path = public as $$
  with m as (select array(select x from jsonb_array_elements_text(case when jsonb_typeof(t.pago->'metodos') = 'array' and jsonb_array_length(t.pago->'metodos') > 0
                                   then t.pago->'metodos' else '["efectivo","transferencia","tarjeta"]'::jsonb end) x
                           where x in ('efectivo', 'transferencia', 'tarjeta') or (x = 'link' and coalesce(t.pago->>'link', '') ~* '^https://')) a)
  select case when cardinality(a) > 0 then a else array['efectivo'] end from m
$$;
-- 'si', 'tarde' (ya va muy avanzado) o null (función apagada o pedido terminado)
create or replace function public.pedido_deja_cancelar(p public.pedidos, t public.tiendas) returns text language sql stable set search_path = public as $$
  select case when not public.pide_on(t, 'pide_cancelar') or p.estado in ('entregado', 'cancelado') then null
              when p.estado = 'nuevo' then 'si'
              when p.estado = 'aceptado' and coalesce(t.pedido_config->'sol'->>'cancela_hasta', 'listo') in ('preparar', 'listo') then 'si'
              when p.estado not in ('listo', 'en_camino', 'aceptado') and coalesce(t.pedido_config->'sol'->>'cancela_hasta', 'listo') = 'listo' then 'si'
              else 'tarde' end
$$;
-- Formas de pago a las que se puede cambiar. Vacío si ya pagó, si ya mandó su comprobante o si falta el precio.
create or replace function public.pedido_deja_pago(p public.pedidos, t public.tiendas) returns text[] language sql stable set search_path = public as $$
  select case when not public.pide_on(t, 'pide_pago') or p.modo = 'mesa' or p.estado in ('entregado', 'cancelado') then '{}'::text[]
              when coalesce(p.anticipo, 0) > 0 and p.pago_estado = 'confirmado' and p.anticipo >= coalesce(p.total, 0) then '{}'::text[]
              when coalesce(p.anticipo, 0) = 0 and p.pago_estado in ('confirmado', 'en_revision') then '{}'::text[]
              when exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p.detalle) = 'array' then p.detalle else '[]'::jsonb end) x where x->'cot' = 'true'::jsonb and x->>'precio' is null) then '{}'::text[]
              else array(select m from unnest(public.metodos_pago(t)) m where m is distinct from p.pago_metodo) end
$$;
create or replace function public.metodo_nombre(m text) returns text language sql immutable as $$
  select case m when 'efectivo' then 'efectivo' when 'transferencia' then 'transferencia' when 'tarjeta' then 'tarjeta con terminal' when 'link' then 'tarjeta en línea' else 'sin especificar' end
$$;
create or replace function public.dinero_txt(n numeric) returns text language sql immutable as $$
  select '$' || to_char(n, case when n = trunc(n) then 'FM999,999,990' else 'FM999,999,990.00' end)
$$;

/* ---------- Al cancelar, entregar o pagar se cierran las solicitudes, y se anota si hay que devolver dinero ---------- */
create or replace function public.pedido_cierra_solicitudes() returns trigger language plpgsql security definer set search_path = public as $$
declare t public.tiendas;
begin
  if new.estado is distinct from old.estado then
    if new.estado = 'cancelado' then
      update public.pedido_solicitudes set estado = case when tipo = 'cancelar' then 'aceptada' else 'cerrada' end, resuelto = now() where pedido_id = new.id and estado = 'pendiente';
      if new.pago_estado in ('confirmado', 'en_revision') and new.devolucion is null then
        select * into t from public.tiendas where id = new.tienda_id;
        if public.pide_on(t, 'pide_cancelar') then new.devolucion := 'pendiente'; end if;
      end if;
    else
      if new.estado = 'entregado' then update public.pedido_solicitudes set estado = 'cerrada', resuelto = now() where pedido_id = new.id and estado = 'pendiente'; end if;
      if old.estado = 'cancelado' and new.devolucion in ('pendiente', 'no_aplica') then new.devolucion := null; end if;
    end if;
  end if;
  -- Si ya mandó su comprobante o ya se confirmó su pago, el cambio de forma de pago ya no aplica (el anticipo va aparte)
  if new.pago_estado is distinct from old.pago_estado and new.pago_estado in ('en_revision', 'confirmado') and coalesce(new.anticipo, 0) = 0 then
    update public.pedido_solicitudes set estado = 'cerrada', resuelto = now() where pedido_id = new.id and tipo = 'pago' and estado = 'pendiente';
  end if;
  return new;
end $$;
drop trigger if exists pedido_cierra_solicitudes on public.pedidos;
create trigger pedido_cierra_solicitudes before update of estado, pago_estado on public.pedidos for each row execute function public.pedido_cierra_solicitudes();

-- Cambia la forma de pago del pedido. Con transferencia o link se vuelve a pedir el comprobante.
create or replace function public.pedido_pon_pago(p_id bigint, p_metodo text, p_con numeric) returns void language plpgsql security definer set search_path = public as $$
declare p public.pedidos; falta numeric;
begin
  select * into p from public.pedidos where id = p_id;
  falta := coalesce(p.total, 0) - case when p.pago_estado = 'confirmado' then coalesce(p.anticipo, 0) else 0 end;
  update public.pedidos set pago_metodo = p_metodo, actualizado = now(),
    pago = case p_metodo
      when 'efectivo' then 'Efectivo' || case when p_con is not null and p_con >= falta then ' (pago con ' || public.dinero_txt(p_con) || ' · cambio ' || public.dinero_txt(p_con - falta) || ')' else '' end
      when 'transferencia' then 'Transferencia (te envío el comprobante)'
      when 'tarjeta' then 'Tarjeta (terminal a la entrega)'
      else 'Tarjeta en línea (link de pago) (pago con el link)' end,
    pago_estado = case when coalesce(anticipo, 0) > 0 then pago_estado when p_metodo in ('transferencia', 'link') then 'por_confirmar' end,
    comprobante = case when coalesce(anticipo, 0) > 0 then comprobante end
   where id = p_id;
end $$;

/* ---------- Lo que hace el cliente desde el link de su pedido ---------- */
create or replace function public.pedido_solicitar(p_codigo text, p_tipo text, p_datos jsonb default '{}'::jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas; d jsonb := coalesce(p_datos, '{}'::jsonb); mot text; met text; con numeric; falta numeric; s bigint; solo boolean := false; r jsonb;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$' for update;
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  r := coalesce(t.pedido_config->'sol', '{}'::jsonb);
  if exists (select 1 from public.pedido_solicitudes where pedido_id = p.id and tipo = p_tipo and estado = 'pendiente') then raise exception 'ya_pendiente' using errcode = 'P0001'; end if;
  if (select count(*) from public.pedido_solicitudes where pedido_id = p.id and tipo = p_tipo) >= 3 then raise exception 'demasiadas' using errcode = 'P0001'; end if;
  if p_tipo = 'cancelar' then
    if public.pedido_deja_cancelar(p, t) is distinct from 'si' then raise exception 'tarde' using errcode = 'P0001'; end if;
    mot := left(nullif(btrim(coalesce(d->>'motivo', '')), ''), 300);
    insert into public.pedido_solicitudes (pedido_id, tipo, motivo) values (p.id, 'cancelar', mot) returning id into s;
    solo := coalesce(r->>'cancela_solo', 'false') = 'true' and p.estado = 'nuevo' and coalesce(p.pago_estado, '') not in ('confirmado', 'en_revision');
    insert into public.pedido_mensajes (pedido_id, de, texto, leido) values (p.id, 'cliente',
      case when solo then '✖️ Cancelé mi pedido.' else '✋ Quiero cancelar mi pedido.' end || coalesce(' Motivo: ' || mot, ''), not solo);
    if solo then update public.pedidos set estado = 'cancelado', actualizado = now() where id = p.id; end if;
  elsif p_tipo = 'pago' then
    met := d->>'metodo';
    if met is null or not (met = any(public.pedido_deja_pago(p, t))) then raise exception 'pago_no' using errcode = 'P0001'; end if;
    if met = 'efectivo' and p.modo = 'domicilio' and (d->>'con') ~ '^[0-9]{1,6}(\.[0-9]{1,2})?$' then
      con := (d->>'con')::numeric;
      falta := coalesce(p.total, 0) - case when p.pago_estado = 'confirmado' then coalesce(p.anticipo, 0) else 0 end;
      if con < falta then raise exception 'con_menor' using errcode = 'P0001'; end if;
    end if;
    insert into public.pedido_solicitudes (pedido_id, tipo, metodo, antes, paga_con) values (p.id, 'pago', met, p.pago_metodo, con) returning id into s;
    solo := coalesce(r->>'pago_solo', 'false') = 'true' and p.estado <> 'en_camino';
    insert into public.pedido_mensajes (pedido_id, de, texto, leido) values (p.id, 'cliente',
      case when solo then '💳 Cambié mi forma de pago: ahora es ' else '💳 Quiero cambiar mi forma de pago a ' end || public.metodo_nombre(met) || coalesce(' (pago con ' || public.dinero_txt(con) || ')', '') || '.', not solo);
    if solo then
      update public.pedido_solicitudes set estado = 'aceptada', resuelto = now() where id = s;
      perform public.pedido_pon_pago(p.id, met, con);
    end if;
  else raise exception 'tipo_invalido' using errcode = 'P0001';
  end if;
  return json_build_object('id', s, 'hecho', solo);
end $$;

create or replace function public.pedido_solicitud_retirar(p_codigo text, p_tipo text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  select id into v_id from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$' for update;
  update public.pedido_solicitudes set estado = 'retirada', resuelto = now() where pedido_id = v_id and tipo = p_tipo and estado = 'pendiente';
  if not found then return false; end if;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (v_id, 'cliente',
    case when p_tipo = 'cancelar' then '🙏 Ya no quiero cancelar. Sigan con mi pedido, por favor.' else '👌 Dejo mi forma de pago como estaba.' end);
  return true;
end $$;

-- Un pedido cancelado ya no recibe comprobantes
create or replace function public.pedido_comprobante(p_codigo text, p_ruta text) returns void
language plpgsql security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if p.estado = 'cancelado' or p.pago_estado is null or p.pago_estado not in ('por_confirmar','en_revision','rechazado') then raise exception 'no_pendiente' using errcode = 'P0001'; end if;
  if coalesce(p_ruta, '') !~ ('^' || p_codigo || '/[A-Za-z0-9_.-]{1,60}$') then raise exception 'ruta_invalida' using errcode = 'P0001'; end if;
  update public.pedidos set comprobante = p_ruta, pago_estado = 'en_revision', actualizado = now() where id = p.id;
  insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'cliente', '📎 Te mandé el comprobante de pago.');
end $$;

/* ---------- Lo que hace la tienda ---------- */
create or replace function public.tienda_solicitud(p_id bigint, p_ok boolean, p_mensaje text default null) returns json
language plpgsql security definer set search_path = public as $$
declare s public.pedido_solicitudes; p public.pedidos; t public.tiendas; txt text := left(btrim(coalesce(p_mensaje, '')), 1000);
begin
  select p2.* into p from public.pedidos p2 join public.pedido_solicitudes x on x.pedido_id = p2.id where x.id = p_id for update of p2;
  if p.id is null or not public.puede(p.tienda_id, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into s from public.pedido_solicitudes where id = p_id;
  if s.estado <> 'pendiente' then return json_build_object('error', 'ya_resuelta', 'estado', s.estado); end if;
  if p_ok and s.tipo = 'pago' then
    select * into t from public.tiendas where id = p.tienda_id;
    if not (s.metodo = any(public.metodos_pago(t))) then return json_build_object('error', 'metodo_apagado'); end if;
  end if;
  update public.pedido_solicitudes set estado = case when p_ok then 'aceptada' else 'rechazada' end, respuesta = nullif(txt, ''), resuelto = now() where id = s.id;
  if p_ok and s.tipo = 'cancelar' then update public.pedidos set estado = 'cancelado', actualizado = now() where id = p.id;
  elsif p_ok then perform public.pedido_pon_pago(p.id, s.metodo, s.paga_con); end if;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt); end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.tienda_devolucion(p_pedido bigint, p_estado text, p_mensaje text default null) returns void
language plpgsql security definer set search_path = public as $$
declare p public.pedidos; txt text := left(btrim(coalesce(p_mensaje, '')), 1000);
begin
  select * into p from public.pedidos where id = p_pedido for update;
  if p.id is null or not public.puede(p.tienda_id, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_estado not in ('pendiente', 'hecha', 'no_aplica') or p.devolucion is null then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.pedidos set devolucion = p_estado, actualizado = now() where id = p.id;
  if txt <> '' then insert into public.pedido_mensajes (pedido_id, de, texto) values (p.id, 'tienda', txt); end if;
end $$;

/* ---------- Lo que ven el cliente y la tienda ---------- */
create or replace function public.pedido_con_solicitudes(j jsonb) returns jsonb language sql stable set search_path = public as $$
  select case when jsonb_typeof(j) = 'object' and (j->>'id') ~ '^[0-9]{1,18}$'
    then j || coalesce((select jsonb_strip_nulls(jsonb_build_object('devolucion', p.devolucion, 'deja_cancelar', public.pedido_deja_cancelar(p, t), 'deja_pago', nullif(to_jsonb(public.pedido_deja_pago(p, t)), '[]'::jsonb),
                'solicitudes', (select jsonb_agg(jsonb_build_object('id', s.id, 'tipo', s.tipo, 'estado', s.estado, 'motivo', s.motivo, 'metodo', s.metodo, 'antes', s.antes, 'paga_con', s.paga_con, 'respuesta', s.respuesta, 'creado', s.creado, 'resuelto', s.resuelto) order by s.id)
                                  from public.pedido_solicitudes s where s.pedido_id = p.id)))
              from public.pedidos p join public.tiendas t on t.id = p.tienda_id where p.id = (j->>'id')::bigint), '{}'::jsonb)
    else j end
$$;
create or replace function public.pedido_ver(p_codigo text) returns json language sql security definer set search_path = public as $$
  select public.pedido_con_solicitudes(public.pedido_con_extras(public.con_numero(public.pedido_ver_sin_numero(p_codigo)::jsonb)))::json
$$;
create or replace function public.tienda_pedido(p_id bigint) returns json language sql security definer set search_path = public as $$
  select public.pedido_con_solicitudes(public.pedido_con_extras(public.con_numero(public.tienda_pedido_sin_numero(p_id)::jsonb)))::json
$$;
-- En las listas: qué está pidiendo el cliente de cada pedido
create or replace function public.con_pide(a jsonb) returns jsonb language sql stable set search_path = public as $$
  select case when jsonb_typeof(a) = 'array' then coalesce((select jsonb_agg(e || coalesce((select jsonb_build_object('pide', jsonb_agg(s.tipo order by s.tipo)) from public.pedido_solicitudes s
             where s.pedido_id = (e->>'id')::bigint and s.estado = 'pendiente' having count(*) > 0), '{}'::jsonb) order by i) from jsonb_array_elements(a) with ordinality x(e, i)), '[]'::jsonb) else a end
$$;
create or replace function public.tienda_pedidos(p_tienda uuid, p_filtro text default 'pendientes', p_limite int default 100) returns json
language sql stable security definer set search_path = public as $$
  select (select (case when r ? 'lista' then jsonb_set(r, '{lista}', public.con_pide(public.con_numeros(r->'lista'))) else r end)
      || jsonb_build_object(
        'solicitudes', (select count(*) from public.pedido_solicitudes s join public.pedidos p on p.id = s.pedido_id where p.tienda_id = p_tienda and s.estado = 'pendiente'),
        'devolver', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'numero', d.numero, 'prueba', d.prueba, 'nombre', d.cliente_nombre, 'monto', coalesce(d.anticipo, d.total)) order by d.id)
                                from (select * from public.pedidos where tienda_id = p_tienda and devolucion = 'pendiente' order by id limit 20) d), '[]'::jsonb))
    from (select public.tienda_pedidos_sin_numero(p_tienda, p_filtro, p_limite)::jsonb as r) x)::json
$$;
create or replace function public.tienda_cocina(p_tienda uuid) returns json language sql stable security definer set search_path = public as $$
  select public.con_pide(public.con_numeros(public.tienda_cocina_sin_numero(p_tienda)::jsonb))::json
$$;

revoke execute on function public.pide_on(public.tiendas, text), public.metodos_pago(public.tiendas), public.pedido_deja_cancelar(public.pedidos, public.tiendas), public.pedido_deja_pago(public.pedidos, public.tiendas),
  public.pedido_cierra_solicitudes(), public.pedido_pon_pago(bigint, text, numeric), public.pedido_con_solicitudes(jsonb), public.con_pide(jsonb),
  public.pedido_solicitar(text, text, jsonb), public.pedido_solicitud_retirar(text, text), public.tienda_solicitud(bigint, boolean, text), public.tienda_devolucion(bigint, text, text) from public, anon, authenticated;
grant execute on function public.pedido_solicitar(text, text, jsonb), public.pedido_solicitud_retirar(text, text) to anon, authenticated;
grant execute on function public.tienda_solicitud(bigint, boolean, text), public.tienda_devolucion(bigint, text, text) to authenticated;
notify pgrst, 'reload schema';
