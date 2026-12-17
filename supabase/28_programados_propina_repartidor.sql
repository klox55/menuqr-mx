-- 28: Pedidos programados, propina y link para el repartidor
--  Necesita las migraciones 16 a 27. Se puede correr más de una vez.
--  * pedidos.programado: fecha y hora en que el cliente quiere su pedido (pedidos para fiesta o para más tarde).
--    El menú la manda en p_datos.programado; solo se acepta de 10 minutos atrás a 15 días adelante y no en mesa.
--  * pedidos.propina: propina que eligió el cliente (ya va sumada en el total). La tienda la prende en
--    Mi tienda → Formas de pago (tiendas.pago.propina = true).
--  * Link para el repartidor: tienda_repartidor() le da al pedido una clave secreta. Con el link
--    /entrega?c=código&k=clave el repartidor ve la dirección, el mapa, cuánto cobrar y marca "En camino" y "Entregado".
--    No necesita cuenta. La clave solo sirve para ese pedido.

-- ---------- 1) Columnas ----------
alter table public.pedidos add column if not exists programado timestamptz;
alter table public.pedidos add column if not exists propina numeric(10,2);
alter table public.pedidos add column if not exists repartidor_clave text;

-- ---------- 2) El menú manda la hora programada y la propina ----------
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'registrar_pedido2_cupon' and pronamespace = 'public'::regnamespace) then
    alter function public.registrar_pedido2(text, text, text, text, jsonb) rename to registrar_pedido2_cupon;
  end if;
end $$;
revoke execute on function public.registrar_pedido2_cupon(text, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.registrar_pedido2(p_slug text, p_token text, p_dispositivo text, p_codigo text, p_datos jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare res json := public.registrar_pedido2_cupon(p_slug, p_token, p_dispositivo, p_codigo, p_datos);
        d jsonb := coalesce(p_datos, '{}'::jsonb); prog timestamptz; prop numeric;
begin
  if res is null or (res->>'id') is null then return res; end if;
  begin prog := (d->>'programado')::timestamptz; exception when others then prog := null; end;
  if prog is not null and (prog < now() - interval '10 minutes' or prog > now() + interval '15 days' or d->>'modo' = 'mesa') then prog := null; end if;
  if (d->>'propina') ~ '^[0-9]+(\.[0-9]+)?$' and (d->>'propina')::numeric between 0.01 and 10000 then prop := round((d->>'propina')::numeric, 2); end if;
  if prog is not null or prop is not null then
    update public.pedidos set programado = coalesce(prog, programado), propina = coalesce(prop, propina)
     where id = (res->>'id')::bigint and codigo = p_codigo;
  end if;
  return res;
end $$;

-- ---------- 3) Se ven en el seguimiento, en el detalle y en la cocina ----------
create or replace function public.pedido_ver(p_codigo text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.pedido_ver_base(p_codigo);
begin
  if r is null or (r->>'id') is null then return r; end if;
  return (r::jsonb || (select jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento, 'programado', p.programado, 'propina', p.propina)
                       from public.pedidos p where p.codigo = p_codigo))::json;
end $$;

create or replace function public.tienda_pedido(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.tienda_pedido_base(p_id);
begin
  if r is null then return r; end if;
  return (r::jsonb || (select jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento, 'programado', p.programado, 'propina', p.propina)
                       from public.pedidos p where p.id = p_id))::json;
end $$;

create or replace function public.tienda_cocina(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(x order by coalesce(x.programado, x.creado)) from (
    select p.id, p.codigo, p.estado, p.creado, p.actualizado, p.modo, p.mesa, p.total, p.envio, p.piezas,
           p.cliente_nombre as nombre, p.cliente_tel as tel, p.direccion, p.referencia, p.pago, p.notas,
           coalesce(p.detalle, '[]'::jsonb) as items, p.cupon, p.descuento, p.programado, p.propina
      from public.pedidos p
     where p.tienda_id = p_tienda and p.codigo is not null
       and p.estado not in ('entregado', 'cancelado')
       and (p.creado > now() - interval '24 hours' or p.programado > now() - interval '24 hours')
     order by coalesce(p.programado, p.creado) limit 80) x), '[]'::json);
end $$;

-- El mesero o la caja también puede apartar un pedido para otro día (ej. "50 hotdogs para el sábado")
create or replace function public.tienda_pedido_manual(p_tienda uuid, p_datos jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_datos, '{}'::jsonb); v_modo text := coalesce(d->>'modo', 'recoger'); v_id bigint; cod text; its jsonb; prog timestamptz;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if v_modo not in ('recoger', 'mesa', 'domicilio') then v_modo := 'recoger'; end if;
  its := public.pedido_limpia_items(d->'items');
  if jsonb_array_length(its) = 0 then raise exception 'sin_productos' using errcode = 'P0001'; end if;
  begin prog := (d->>'programado')::timestamptz; exception when others then prog := null; end;
  if prog is not null and (prog < now() - interval '10 minutes' or prog > now() + interval '60 days' or v_modo = 'mesa') then prog := null; end if;
  cod := encode(extensions.gen_random_bytes(12), 'hex');
  perform set_config('menuqr.manual', 'si', true);
  insert into public.pedidos (tienda_id, modo, total, piezas, mesa, codigo, estado, detalle, cliente_nombre, cliente_tel,
                              direccion, pago, notas, pago_metodo, programado)
  values (p_tienda, v_modo,
    case when (d->>'total') ~ '^[0-9]+(\.[0-9]+)?$' and (d->>'total')::numeric <= 100000 then round((d->>'total')::numeric, 2) end,
    (select coalesce(sum((x->>'cant')::int), 0) from jsonb_array_elements(its) x),
    case when v_modo = 'mesa' and (d->>'mesa') ~ '^[0-9]{1,4}$' then (d->>'mesa')::int end,
    cod, 'aceptado', its,
    coalesce(left(nullif(btrim(coalesce(d->>'nombre', '')), ''), 60), case when v_modo = 'mesa' then 'Mesa ' || coalesce(d->>'mesa', '') else 'Mostrador' end),
    left(nullif(regexp_replace(coalesce(d->>'tel', ''), '\D', '', 'g'), ''), 15),
    case when v_modo = 'domicilio' then left(nullif(btrim(coalesce(d->>'direccion', '')), ''), 200) end,
    left(nullif(btrim(coalesce(d->>'pago', '')), ''), 120),
    left(nullif(btrim(coalesce(d->>'notas', '')), ''), 300),
    case when d->>'pago_metodo' in ('efectivo','transferencia','link','tarjeta') then d->>'pago_metodo' end,
    prog)
  returning id into v_id;
  perform set_config('menuqr.manual', '', true);
  return json_build_object('id', v_id, 'codigo', cod);
end $$;

-- ---------- 4) Link para el repartidor ----------
-- La tienda pide el link (crea la clave la primera vez y regresa la misma después)
create or replace function public.tienda_repartidor(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.puede(p.tienda_id, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p.repartidor_clave is null then
    update public.pedidos set repartidor_clave = encode(extensions.gen_random_bytes(12), 'hex') where id = p.id returning * into p;
  end if;
  return json_build_object('codigo', p.codigo, 'clave', p.repartidor_clave);
end $$;

-- Lo que ve el repartidor (solo con la clave de ese pedido)
create or replace function public.entrega_ver(p_codigo text, p_clave text) returns json
language plpgsql stable security definer set search_path = public as $$
declare p public.pedidos; t public.tiendas;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$';
  if p.id is null or p.repartidor_clave is null or p_clave is distinct from p.repartidor_clave then return null; end if;
  select * into t from public.tiendas where id = p.tienda_id;
  return json_build_object('id', p.id, 'estado', p.estado, 'modo', p.modo, 'total', p.total, 'envio', p.envio, 'propina', p.propina,
    'nombre', p.cliente_nombre, 'tel', p.cliente_tel, 'direccion', p.direccion, 'colonia', p.colonia, 'referencia', p.referencia,
    'lat', p.lat, 'lng', p.lng, 'pago', p.pago, 'pago_estado', p.pago_estado, 'notas', p.notas, 'programado', p.programado,
    'items', coalesce(p.detalle, '[]'::jsonb), 'creado', p.creado,
    'tienda', json_build_object('nombre', t.nombre, 'whatsapp', t.whatsapp, 'tema', t.tema));
end $$;

-- El repartidor marca "En camino" o "Entregado"
create or replace function public.entrega_marcar(p_codigo text, p_clave text, p_estado text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$' for update;
  if p.id is null or p.repartidor_clave is null or p_clave is distinct from p.repartidor_clave then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_estado not in ('en_camino', 'entregado') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if p.estado in ('entregado', 'cancelado') then return json_build_object('estado', p.estado); end if;
  update public.pedidos set estado = p_estado, actualizado = now() where id = p.id;
  return json_build_object('estado', p_estado);
end $$;

-- ---------- 5) Direcciones que no puede usar una tienda (son páginas del sitio) ----------
create or replace function public.slug_reservado(p_slug text) returns boolean
language sql immutable set search_path to 'public' as $$
  select p_slug = any(array['panel','admin','tarjeta','aviso','index','img','vendor','unete','registro',
                            'api','www','app','login','super','menu','ayuda','soporte','precios','video-promo',
                            'pedido','listos','nosotros','entrega']);
$$;

-- ---------- 6) Permisos ----------
revoke execute on function public.registrar_pedido2(text, text, text, text, jsonb) from public;
grant execute on function public.registrar_pedido2(text, text, text, text, jsonb) to anon, authenticated;
revoke execute on function public.pedido_ver(text) from public;
grant execute on function public.pedido_ver(text) to anon, authenticated;
revoke execute on function public.tienda_pedido(bigint) from public, anon;
grant execute on function public.tienda_pedido(bigint) to authenticated;
revoke execute on function public.tienda_cocina(uuid) from public, anon;
grant execute on function public.tienda_cocina(uuid) to authenticated;
revoke execute on function public.tienda_pedido_manual(uuid, jsonb) from public, anon;
grant execute on function public.tienda_pedido_manual(uuid, jsonb) to authenticated;
revoke execute on function public.tienda_repartidor(bigint) from public, anon;
grant execute on function public.tienda_repartidor(bigint) to authenticated;
revoke execute on function public.entrega_ver(text, text) from public;
grant execute on function public.entrega_ver(text, text) to anon, authenticated;
revoke execute on function public.entrega_marcar(text, text, text) from public;
grant execute on function public.entrega_marcar(text, text, text) to anon, authenticated;
