-- 27: Puestos de comida rápida (hotdogs, hamburguesas, tacos…)
--  Necesita las migraciones 16 a 25. Se puede correr más de una vez.
--  * tiendas.ingredientes: lo que lleva cada producto, para que el cliente quite lo que no quiere.
--      { "<id del producto>": [ { "n": "Cebolla" }, { "n": "Pan", "fijo": true } ] }
--      "fijo" = no se puede quitar (si se acaba, el producto se agota).
--      La cambia quien tenga permiso de productos, desde Menú y precios (tienda_ingredientes).
--  * tiendas.turno: lo que cambia durante el día. Lo cambia quien tenga permiso de pedidos con tienda_turno().
--      espera          minutos de espera que ve el cliente antes de pedir (0 o vacío = no se muestra)
--      espera_hasta    hasta cuándo se muestra la espera (después se borra sola en pantalla)
--      domicilio_hasta envíos a domicilio pausados hasta esta hora (el menú sigue abierto para recoger y mesa)
--      agotados        ingredientes que se acabaron hoy ("tocino"); agotados_fecha = el día en que se marcaron
--  * Las dos salen solas en el menú (menu_tienda usa to_jsonb de la tienda).
--  * tienda_cocina(): pedidos pendientes con sus productos, para la vista de cocina y la comanda.
--  * tienda_pedido_manual(): el mesero o la caja captura el pedido de un cliente sin celular.
--  * pedidos_tablero(): pantalla "Pedidos listos" para una tablet en el local. Solo número de pedido,
--    primer nombre y estado, y solo si la tienda la prendió (pedido_config.tablero = true).
--  * horario.por_dia (dentro de la columna horario que ya existe) no necesita cambios en la base.

-- ---------- 1) Columnas ----------
alter table public.tiendas add column if not exists ingredientes jsonb not null default '{}'::jsonb;
alter table public.tiendas add column if not exists turno jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.tiendas add constraint tiendas_ingredientes_chk
    check (jsonb_typeof(ingredientes) = 'object' and pg_column_size(ingredientes) < 60000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tiendas add constraint tiendas_turno_chk
    check (jsonb_typeof(turno) = 'object' and pg_column_size(turno) < 8000);
exception when duplicate_object then null; end $$;

-- El público (anon) lee estas columnas igual que las demás (ver migración 25)
grant select (ingredientes, turno) on public.tiendas to anon;

-- Las dos columnas se cambian solo con sus funciones (tienda_ingredientes y tienda_turno), que revisan
-- permisos y cambian solo una parte. Así un cajero no pisa lo que guardó otra persona al mismo tiempo.
create or replace function public.proteger_cocina() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not coalesce(public.es_super(), false) and coalesce(current_setting('menuqr.cocina', true), '') <> 'si' then
    if new.ingredientes is distinct from old.ingredientes then new.ingredientes := old.ingredientes; end if;
    if new.turno is distinct from old.turno then new.turno := old.turno; end if;
  end if;
  return new;
end $$;
drop trigger if exists proteger_cocina on public.tiendas;
create trigger proteger_cocina before update on public.tiendas for each row execute function public.proteger_cocina();

-- Guarda lo que lleva un producto. p_lista = [{n, fijo}] (vacía = quitar). Requiere permiso de productos.
create or replace function public.tienda_ingredientes(p_tienda uuid, p_platillo uuid, p_lista jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r jsonb := '[]'::jsonb; x jsonb; n text; i int := 0; todo jsonb;
begin
  if not public.puede(p_tienda, 'productos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not exists (select 1 from public.platillos where id = p_platillo and tienda_id = p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_lista is not null and jsonb_typeof(p_lista) = 'array' then
    for x in select * from jsonb_array_elements(p_lista) loop
      exit when i >= 20;
      n := left(btrim(regexp_replace(coalesce(x->>'n', ''), '\s+', ' ', 'g')), 40);
      if n <> '' and not exists (select 1 from jsonb_array_elements(r) y where lower(y->>'n') = lower(n)) then
        r := r || jsonb_build_array(case when coalesce((x->>'fijo')::boolean, false) then jsonb_build_object('n', n, 'fijo', true) else jsonb_build_object('n', n) end);
        i := i + 1;
      end if;
    end loop;
  end if;
  -- Se limpian los productos que ya no existen
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into todo
    from jsonb_each((select ingredientes from public.tiendas where id = p_tienda)) e(k, v)
   where k <> p_platillo::text and exists (select 1 from public.platillos p where p.tienda_id = p_tienda and p.id::text = k);
  if jsonb_array_length(r) > 0 then todo := todo || jsonb_build_object(p_platillo::text, r); end if;
  perform set_config('menuqr.cocina', 'si', true);
  update public.tiendas set ingredientes = todo where id = p_tienda;
  perform set_config('menuqr.cocina', '', true);
  return r;
end $$;

-- ---------- 2) Cambiar el turno (espera, pausa de envíos, ingredientes agotados) ----------
-- p_cambios trae solo lo que cambia. Regresa el turno completo.
create or replace function public.tienda_turno(p_tienda uuid, p_cambios jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; tz text; r jsonb; c jsonb := coalesce(p_cambios, '{}'::jsonb); lst jsonb := '[]'::jsonb; x text;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into t from public.tiendas where id = p_tienda for update;
  if t.id is null then raise exception 'sin_permiso' using errcode = '42501'; end if;
  tz := coalesce(t.zona_horaria, 'America/Mexico_City');
  r := coalesce(t.turno, '{}'::jsonb);
  if c ? 'espera' then
    if (c->>'espera') ~ '^[0-9]{1,3}$' and (c->>'espera')::int between 1 and 240 then
      r := r || jsonb_build_object('espera', (c->>'espera')::int,
             'espera_hasta', to_jsonb(now() + make_interval(hours => least(greatest(coalesce(nullif(c->>'horas', '')::int, 3), 1), 12))));
    else r := r - 'espera' - 'espera_hasta'; end if;
  end if;
  if c ? 'domicilio_min' then
    if (c->>'domicilio_min') ~ '^[0-9]{1,3}$' and (c->>'domicilio_min')::int between 1 and 720 then
      r := r || jsonb_build_object('domicilio_hasta', to_jsonb(now() + make_interval(mins => (c->>'domicilio_min')::int)));
    else r := r - 'domicilio_hasta'; end if;
  end if;
  if c ? 'agotados' and jsonb_typeof(c->'agotados') = 'array' then
    for x in select distinct lower(left(btrim(v), 40)) from jsonb_array_elements_text(c->'agotados') v where btrim(v) <> '' limit 40 loop
      lst := lst || to_jsonb(x);
    end loop;
    r := r || jsonb_build_object('agotados', lst, 'agotados_fecha', to_char(now() at time zone tz, 'YYYY-MM-DD'));
  end if;
  perform set_config('menuqr.cocina', 'si', true);
  update public.tiendas set turno = r where id = p_tienda;
  perform set_config('menuqr.cocina', '', true);
  return r;
end $$;

-- ---------- 3) Vista de cocina: pedidos pendientes con sus productos (más viejos primero) ----------
create or replace function public.tienda_cocina(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(x order by x.creado) from (
    select p.id, p.codigo, p.estado, p.creado, p.actualizado, p.modo, p.mesa, p.total, p.envio, p.piezas,
           p.cliente_nombre as nombre, p.cliente_tel as tel, p.direccion, p.referencia, p.pago, p.notas,
           coalesce(p.detalle, '[]'::jsonb) as items, p.cupon, p.descuento
      from public.pedidos p
     where p.tienda_id = p_tienda and p.codigo is not null
       and p.estado not in ('entregado', 'cancelado')
       and p.creado > now() - interval '24 hours'
     order by p.creado limit 60) x), '[]'::json);
end $$;

-- ---------- 4) Pantalla "Pedidos listos" (para una tablet en el local) ----------
create or replace function public.pedidos_tablero(p_slug text) returns json
language plpgsql stable security definer set search_path = public as $$
declare t public.tiendas;
begin
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null then return null; end if;
  if not coalesce((t.pedido_config->>'tablero')::boolean, false) or not public.tienda_fun(t, 'seguimiento') then
    return json_build_object('activo', false, 'nombre', t.nombre, 'tema', t.tema);
  end if;
  return json_build_object('activo', true, 'nombre', t.nombre, 'tema', t.tema, 'ahora', now(),
    'pedidos', coalesce((select json_agg(json_build_object(
        'id', p.id, 'estado', case when p.estado in ('listo', 'en_camino') then 'listo' else 'preparando' end,
        'nombre', case when p.modo = 'mesa' and p.mesa is not null then 'Mesa ' || p.mesa
                       when p.cliente_nombre = 'Mostrador' then null
                       else nullif(left(split_part(btrim(coalesce(p.cliente_nombre, '')), ' ', 1), 12), '') end,
        'actualizado', p.actualizado) order by p.creado)
      from public.pedidos p
     where p.tienda_id = t.id and p.codigo is not null and p.modo in ('recoger', 'mesa')
       and p.creado > now() - interval '8 hours'
       and (p.estado in ('nuevo', 'aceptado', 'preparando') or p.estado like 'x\_%'
            or (p.estado = 'listo' and p.actualizado > now() - interval '45 minutes'))), '[]'::json));
end $$;

-- ---------- 5) Tomar pedido en el panel (mesero o caja) ----------
-- Para clientes sin celular o sin internet: el equipo captura el pedido y entra igual a cocina,
-- comanda, corte de ventas y pantalla de listos. Entra ya "aceptado" y no manda aviso push (lo capturó el equipo).
create or replace function public.tienda_pedido_manual(p_tienda uuid, p_datos jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_datos, '{}'::jsonb); v_modo text := coalesce(d->>'modo', 'recoger'); v_id bigint; cod text; its jsonb;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if v_modo not in ('recoger', 'mesa', 'domicilio') then v_modo := 'recoger'; end if;
  its := public.pedido_limpia_items(d->'items');
  if jsonb_array_length(its) = 0 then raise exception 'sin_productos' using errcode = 'P0001'; end if;
  cod := encode(extensions.gen_random_bytes(12), 'hex');
  perform set_config('menuqr.manual', 'si', true);
  insert into public.pedidos (tienda_id, modo, total, piezas, mesa, codigo, estado, detalle, cliente_nombre, cliente_tel,
                              direccion, pago, notas, pago_metodo)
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
    case when d->>'pago_metodo' in ('efectivo','transferencia','link','tarjeta') then d->>'pago_metodo' end)
  returning id into v_id;
  perform set_config('menuqr.manual', '', true);
  return json_build_object('id', v_id, 'codigo', cod);
end $$;

-- El aviso push de "pedido nuevo" no sale cuando el pedido lo capturó el equipo en el panel
create or replace function public.push_trg_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.codigo is not null then
    if coalesce(current_setting('menuqr.manual', true), '') <> 'si' then
      perform public.push_disparar('pedido', new.tienda_id, new.id);
    end if;
  elsif tg_op = 'UPDATE' and new.pago_estado = 'en_revision' and old.pago_estado is distinct from 'en_revision' then
    perform public.push_disparar('pago', new.tienda_id, new.id);
  end if;
  return null;
end $$;
revoke execute on function public.push_trg_pedido() from public, anon, authenticated;

-- ---------- 6) Direcciones que no puede usar una tienda (son páginas del sitio) ----------
create or replace function public.slug_reservado(p_slug text) returns boolean
language sql immutable set search_path to 'public' as $$
  select p_slug = any(array['panel','admin','tarjeta','aviso','index','img','vendor','unete','registro',
                            'api','www','app','login','super','menu','ayuda','soporte','precios','video-promo',
                            'pedido','listos','nosotros']);
$$;

-- ---------- 7) Permisos ----------
revoke execute on function public.tienda_turno(uuid, jsonb) from public, anon;
grant execute on function public.tienda_turno(uuid, jsonb) to authenticated;
revoke execute on function public.tienda_ingredientes(uuid, uuid, jsonb) from public, anon;
grant execute on function public.tienda_ingredientes(uuid, uuid, jsonb) to authenticated;
revoke execute on function public.tienda_cocina(uuid) from public, anon;
grant execute on function public.tienda_cocina(uuid) to authenticated;
revoke execute on function public.tienda_pedido_manual(uuid, jsonb) from public, anon;
grant execute on function public.tienda_pedido_manual(uuid, jsonb) to authenticated;
revoke execute on function public.pedidos_tablero(text) from public;
grant execute on function public.pedidos_tablero(text) to anon, authenticated;
revoke execute on function public.proteger_cocina() from public, anon, authenticated;
