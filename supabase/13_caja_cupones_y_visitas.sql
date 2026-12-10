-- =====================================================================
-- 13) Caja: validar y canjear cupones, sumar visitas, regalos automáticos
--
--  * caja_buscar(tienda, texto): el personal escribe el código del cupón,
--    el código de la tarjeta o el celular del cliente y ve sus regalos.
--  * caja_canjear(cupon): marca un cupón como usado (una sola vez).
--  * caja_visita(cliente): suma un sello. Al llegar a "visitas_para_cortesia"
--    se crea solo el cupón de la cortesía.
--  * dar_cupon_cumple(cliente): en el mes de su cumpleaños se crea solo el
--    regalo de cumpleaños (uno por año). Se revisa al buscar en caja y cuando
--    el cliente abre su tarjeta.
--
--  Todo pasa por funciones "security definer": las tablas siguen cerradas
--  para escritura directa. Solo el personal de la tienda (dueño o caja) puede usarlas.
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- Fecha de hoy en México (para cumpleaños y vencimientos)
create or replace function public.hoy_mx() returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'America/Mexico_City')::date;
$$;

-- Regalo de cumpleaños: uno por año, válido hasta fin de su mes.
create or replace function public.dar_cupon_cumple(p_cliente uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.clientes; t public.tiendas; hoy date := public.hoy_mx();
begin
  select * into c from public.clientes where id = p_cliente;
  if not found or c.cumple_mes <> extract(month from hoy) then return; end if;
  select * into t from public.tiendas where id = c.tienda_id;
  if t.regalo_cumple is null or btrim(t.regalo_cumple) = '' then return; end if;
  if exists (select 1 from public.cupones u where u.cliente_id = c.id and u.tipo = 'cumple'
             and extract(year from (u.creado at time zone 'America/Mexico_City')) = extract(year from hoy)) then return; end if;
  insert into public.cupones (tienda_id, cliente_id, tipo, descripcion, codigo, vence)
  values (t.id, c.id, 'cumple', t.regalo_cumple, public.codigo_aleatorio(6),
          (date_trunc('month', hoy) + interval '1 month - 1 day')::date);
end $$;
revoke execute on function public.dar_cupon_cumple(uuid) from public, anon, authenticated;

-- Ficha del cliente para la caja
create or replace function public.ficha_caja(p_cliente uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', c.id, 'nombre', c.nombre, 'celular', c.celular,
    'cumple_dia', c.cumple_dia, 'cumple_mes', c.cumple_mes,
    'visitas', (select count(*) from public.visitas v where v.cliente_id = c.id),
    'ultima_visita', (select max(v.creado) from public.visitas v where v.cliente_id = c.id),
    'visitas_para_cortesia', t.visitas_para_cortesia, 'cortesia', t.cortesia,
    'pendientes', coalesce((select json_agg(json_build_object('id', u.id, 'tipo', u.tipo, 'descripcion', u.descripcion,
                    'codigo', u.codigo, 'vence', u.vence) order by u.creado)
                  from public.cupones u where u.cliente_id = c.id and u.canjeado_en is null
                    and (u.vence is null or u.vence >= public.hoy_mx())), '[]'::json),
    'usados', coalesce((select json_agg(x) from (select json_build_object('tipo', u.tipo, 'descripcion', u.descripcion,
                    'codigo', u.codigo, 'canjeado_en', u.canjeado_en) as x
                  from public.cupones u where u.cliente_id = c.id and u.canjeado_en is not null
                  order by u.canjeado_en desc limit 5) s), '[]'::json))
  from public.clientes c join public.tiendas t on t.id = c.tienda_id where c.id = p_cliente;
$$;
revoke execute on function public.ficha_caja(uuid) from public, anon, authenticated;

-- Buscar por código de cupón, código de tarjeta o celular
create or replace function public.caja_buscar(p_tienda uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare
  txt text := upper(regexp_replace(coalesce(p_texto, ''), '[^A-Za-z0-9]', '', 'g'));
  dig text := regexp_replace(coalesce(p_texto, ''), '[^0-9]', '', 'g');
  v_cli uuid; u public.cupones; v_cupon json := null;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if length(txt) < 4 then raise exception 'texto_corto' using errcode = 'P0001'; end if;

  -- 1) ¿Es un código de cupón?
  select * into u from public.cupones where tienda_id = p_tienda and codigo = txt;
  if found then
    v_cli := u.cliente_id;
    v_cupon := json_build_object('id', u.id, 'tipo', u.tipo, 'descripcion', u.descripcion, 'codigo', u.codigo,
      'vence', u.vence, 'canjeado_en', u.canjeado_en,
      'vencido', u.vence is not null and u.vence < public.hoy_mx());
  end if;
  -- 2) ¿Código de tarjeta?
  if v_cli is null then select id into v_cli from public.clientes where tienda_id = p_tienda and codigo = txt; end if;
  -- 3) ¿Celular?
  if v_cli is null and length(dig) in (10, 12) then
    select id into v_cli from public.clientes where tienda_id = p_tienda and celular = '52' || right(dig, 10);
  end if;
  if v_cli is null then return json_build_object('encontrado', false); end if;

  perform public.dar_cupon_cumple(v_cli);
  return json_build_object('encontrado', true, 'cupon', v_cupon, 'cliente', public.ficha_caja(v_cli));
end $$;

-- Canjear (marcar como usado) un cupón
create or replace function public.caja_canjear(p_cupon uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u public.cupones;
begin
  select * into u from public.cupones where id = p_cupon for update;
  if not found or not public.es_miembro(u.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if u.canjeado_en is not null then raise exception 'ya_canjeado' using errcode = 'P0001'; end if;
  if u.vence is not null and u.vence < public.hoy_mx() then raise exception 'cupon_vencido' using errcode = 'P0001'; end if;
  update public.cupones set canjeado_en = now(), canjeado_por = auth.uid() where id = u.id;
  return public.ficha_caja(u.cliente_id);
end $$;

-- Sumar una visita (sello). Evita doble toque: máximo una visita cada 2 horas.
create or replace function public.caja_visita(p_cliente uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c public.clientes; t public.tiendas; n int; nueva json := null; u public.cupones;
begin
  select * into c from public.clientes where id = p_cliente for update;
  if not found or not public.es_miembro(c.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if exists (select 1 from public.visitas where cliente_id = c.id and creado > now() - interval '2 hours') then
    raise exception 'visita_reciente' using errcode = 'P0001';
  end if;
  select * into t from public.tiendas where id = c.tienda_id;
  insert into public.visitas (tienda_id, cliente_id, registrada_por) values (c.tienda_id, c.id, auth.uid());
  select count(*) into n from public.visitas where cliente_id = c.id;
  if t.visitas_para_cortesia is not null and coalesce(btrim(t.cortesia), '') <> '' and n % t.visitas_para_cortesia = 0 then
    insert into public.cupones (tienda_id, cliente_id, tipo, descripcion, codigo, vence)
    values (t.id, c.id, 'cortesia', t.cortesia, public.codigo_aleatorio(6), public.hoy_mx() + 60)
    returning * into u;
    nueva := json_build_object('descripcion', u.descripcion, 'codigo', u.codigo);
  end if;
  return json_build_object('cortesia_nueva', nueva, 'cliente', public.ficha_caja(c.id));
end $$;

revoke execute on function public.caja_buscar(uuid, text) from public, anon;
revoke execute on function public.caja_canjear(uuid) from public, anon;
revoke execute on function public.caja_visita(uuid) from public, anon;
grant execute on function public.caja_buscar(uuid, text) to authenticated;
grant execute on function public.caja_canjear(uuid) to authenticated;
grant execute on function public.caja_visita(uuid) to authenticated;

-- La tarjeta del cliente ahora también crea su regalo de cumpleaños cuando toca
-- y usa la fecha de México para los vencimientos.
create or replace function public.mi_tarjeta(p_codigo text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_cli uuid;
begin
  select c.id into v_cli from public.clientes c join public.tiendas t on t.id = c.tienda_id
  where c.codigo = upper(btrim(p_codigo)) and t.activa;
  if v_cli is null then return null; end if;
  perform public.dar_cupon_cumple(v_cli);
  return (select json_build_object(
    'nombre', c.nombre, 'tienda', t.nombre, 'slug', t.slug, 'tarjeta', c.codigo,
    'visitas', (select count(*) from public.visitas v where v.cliente_id = c.id),
    'visitas_para_cortesia', t.visitas_para_cortesia, 'cortesia', t.cortesia,
    'cupones', coalesce((select json_agg(json_build_object('tipo', u.tipo, 'descripcion', u.descripcion,
                 'codigo', u.codigo, 'vence', u.vence) order by u.creado)
               from public.cupones u
               where u.cliente_id = c.id and u.canjeado_en is null and (u.vence is null or u.vence >= public.hoy_mx())), '[]'::json))
    from public.clientes c join public.tiendas t on t.id = c.tienda_id where c.id = v_cli);
end $$;
revoke execute on function public.mi_tarjeta(text) from public;
grant execute on function public.mi_tarjeta(text) to anon, authenticated;
