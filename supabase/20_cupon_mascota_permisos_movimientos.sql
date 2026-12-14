-- =====================================================================
-- 20 · Cupón sorpresa de la mascota, permisos nuevos de caja,
--      configuración de pedidos para cajeros y movimientos de pedidos.
--
--  * premios_mascota: el cupón sorpresa que gana el cliente jugando con
--    la mascota. Uno por teléfono (dispositivo) y uno por cuenta en cada
--    tienda. La tienda lo prende y elige el % en Mascota (mascota.premio).
--    El súper admin lo puede apagar con funciones.msc_premio = false.
--  * mascota_premio: el menú pide (o crea) el cupón del cliente.
--  * mascota_premio_usar: lo marca como usado al mandar el pedido.
--  * caja_buscar ahora también encuentra estos cupones; caja_canjear_premio
--    los marca como usados desde Caja.
--  * Permisos nuevos para cajeros: pedidos_config_ver, pedidos_config y corte.
--  * tienda_pedidos_cfg: guarda "Cómo recibes pedidos" y "Mensajes de
--    pedidos" para cajeros con permiso (el dueño también la puede usar).
--  * tienda_movimientos_pedidos: los cambios de estado y de pago de cada
--    pedido, con quién los hizo, para la pestaña Historial (solo el dueño).
--  * Campaña de venta (cobro de mensualidad): ajustes.cobro. Apagado = todas
--    las tiendas tienen todo incluido y nadie ve planes ni pagos. El súper
--    admin lo prende desde su panel cuando quiera empezar a cobrar.
-- Necesita las migraciones 18 y 19. Se puede correr más de una vez.
-- =====================================================================

-- ---------- 1) Permisos nuevos ----------
create or replace function public.permisos_validos(p text[]) returns text[]
language sql immutable as $$
  select coalesce(array_agg(distinct x order by x), '{}') from unnest(coalesce(p, '{}')) x
   where x in ('pedidos','caja','clientes','opiniones','stats','precios','productos','promos',
               'pedidos_config_ver','pedidos_config','corte')
$$;

-- ---------- 2) Cupón sorpresa de la mascota ----------
create table if not exists public.premios_mascota (
  id uuid primary key default gen_random_uuid(),
  tienda_id uuid not null references public.tiendas(id) on delete cascade,
  codigo text not null,
  pct int not null check (pct between 1 and 50),
  dispositivo text,
  cuenta_id uuid,
  vence date,
  creado timestamptz not null default now(),
  canjeado_en timestamptz,
  canjeado_por uuid,
  pedido_id bigint
);
create unique index if not exists premios_mascota_codigo on public.premios_mascota (tienda_id, codigo);
create unique index if not exists premios_mascota_disp on public.premios_mascota (tienda_id, dispositivo) where dispositivo is not null;
create unique index if not exists premios_mascota_cuenta on public.premios_mascota (tienda_id, cuenta_id) where cuenta_id is not null;
alter table public.premios_mascota enable row level security;
-- Sin políticas: solo se usa a través de las funciones de abajo.

-- ¿La tienda da cupón sorpresa? Devuelve el % (o null si no)
create or replace function public.premio_pct(t public.tiendas) returns int
language sql stable set search_path = public as $$
  select case when t.activa and public.funcion_on(t.funciones, 'mascota') and public.funcion_on(t.funciones, 'msc_premio')
               and jsonb_typeof(t.mascota) = 'object' and jsonb_typeof(t.mascota->'premio') = 'object'
               and coalesce(t.mascota->'premio'->>'on', 'false') = 'true'
              then least(50, greatest(1, case when (t.mascota->'premio'->>'pct') ~ '^[0-9]{1,2}$' then (t.mascota->'premio'->>'pct')::int else 10 end))
         end
$$;

-- El menú pide el cupón del cliente. Con p_crear = true lo crea si aún no tiene (ganó jugando).
create or replace function public.mascota_premio(p_slug text, p_dispositivo text, p_token text default null, p_crear boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; v_cuenta uuid; dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
        u public.premios_mascota; v_pct int; cod text; i int := 0;
begin
  select * into t from public.tiendas where slug = p_slug;
  if t.id is null then return null; end if;
  if p_token is not null then v_cuenta := public.cuenta_de_token(p_token); end if;
  if dis is null and v_cuenta is null then return null; end if;
  select * into u from public.premios_mascota
   where tienda_id = t.id and ((dis is not null and dispositivo = dis) or (v_cuenta is not null and cuenta_id = v_cuenta))
   order by creado limit 1;
  if u.id is null then
    v_pct := public.premio_pct(t);
    if not coalesce(p_crear, false) or v_pct is null then return null; end if;
    -- Freno anti-abuso: máximo 300 cupones nuevos por tienda al día
    if (select count(*) from public.premios_mascota where tienda_id = t.id and creado > now() - interval '1 day') >= 300 then return null; end if;
    loop
      cod := 'M' || public.codigo_aleatorio(5); i := i + 1;
      exit when not exists (select 1 from public.premios_mascota where tienda_id = t.id and codigo = cod)
            and not exists (select 1 from public.cupones where tienda_id = t.id and codigo = cod);
      if i > 20 then return null; end if;
    end loop;
    insert into public.premios_mascota (tienda_id, codigo, pct, dispositivo, cuenta_id, vence)
    values (t.id, cod, v_pct, dis, v_cuenta, public.hoy_mx() + 30)
    on conflict do nothing returning * into u;
    if u.id is null then return null; end if;
    return json_build_object('codigo', u.codigo, 'pct', u.pct, 'vence', u.vence, 'usado', false, 'nuevo', true);
  end if;
  if v_cuenta is not null and u.cuenta_id is null then
    update public.premios_mascota set cuenta_id = v_cuenta where id = u.id
       and not exists (select 1 from public.premios_mascota x where x.tienda_id = t.id and x.cuenta_id = v_cuenta);
  end if;
  return json_build_object('codigo', u.codigo, 'pct', u.pct, 'vence', u.vence,
    'usado', u.canjeado_en is not null, 'vencido', u.vence is not null and u.vence < public.hoy_mx(), 'nuevo', false);
end $$;

-- Al mandar el pedido con el cupón: queda usado y ligado al pedido
create or replace function public.mascota_premio_usar(p_slug text, p_dispositivo text, p_token text, p_codigo text, p_pedido text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; v_cuenta uuid; dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40); v_ped bigint; n int;
begin
  select * into t from public.tiendas where slug = p_slug;
  if t.id is null then return false; end if;
  if p_token is not null then v_cuenta := public.cuenta_de_token(p_token); end if;
  select id into v_ped from public.pedidos where tienda_id = t.id and codigo = p_pedido;
  update public.premios_mascota set canjeado_en = now(), pedido_id = v_ped
   where tienda_id = t.id and codigo = upper(btrim(coalesce(p_codigo, ''))) and canjeado_en is null
     and (vence is null or vence >= public.hoy_mx())
     and ((dis is not null and dispositivo = dis) or (v_cuenta is not null and cuenta_id = v_cuenta));
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Caja: buscar también encuentra los cupones sorpresa
do $$ begin
  if to_regprocedure('public.caja_buscar_base(uuid,text)') is null then
    alter function public.caja_buscar(uuid, text) rename to caja_buscar_base;
  end if;
end $$;
revoke execute on function public.caja_buscar_base(uuid, text) from public, anon, authenticated;

create or replace function public.caja_buscar(p_tienda uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare txt text := upper(regexp_replace(coalesce(p_texto, ''), '[^A-Za-z0-9]', '', 'g')); u public.premios_mascota;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into u from public.premios_mascota where tienda_id = p_tienda and codigo = txt;
  if found then
    return json_build_object('encontrado', true, 'cliente', null, 'cupon', null, 'premio', json_build_object(
      'id', u.id, 'codigo', u.codigo, 'pct', u.pct, 'vence', u.vence, 'creado', u.creado, 'canjeado_en', u.canjeado_en,
      'pedido_id', u.pedido_id, 'vencido', u.vence is not null and u.vence < public.hoy_mx()));
  end if;
  return public.caja_buscar_base(p_tienda, p_texto);
end $$;

create or replace function public.caja_canjear_premio(p_premio uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u public.premios_mascota;
begin
  select * into u from public.premios_mascota where id = p_premio for update;
  if not found or not public.es_miembro(u.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if u.canjeado_en is not null then raise exception 'ya_canjeado' using errcode = 'P0001'; end if;
  if u.vence is not null and u.vence < public.hoy_mx() then raise exception 'cupon_vencido' using errcode = 'P0001'; end if;
  update public.premios_mascota set canjeado_en = now(), canjeado_por = auth.uid() where id = u.id;
  return json_build_object('codigo', u.codigo, 'pct', u.pct);
end $$;

-- Para el panel: cuántos cupones sorpresa se han ganado y usado
create or replace function public.tienda_premios(p_tienda uuid) returns json
language sql stable security definer set search_path = public as $$
  select case when public.es_miembro(p_tienda, array['dueno']) then json_build_object(
    'ganados', count(*), 'usados', count(canjeado_en),
    'ultimos30', count(*) filter (where creado > now() - interval '30 days')) end
    from public.premios_mascota where tienda_id = p_tienda
$$;

-- ---------- 3) Configuración de pedidos para cajeros ----------
create or replace function public.tienda_pedidos_cfg(p_tienda uuid, p_config jsonb default null, p_mensajes jsonb default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas;
begin
  if not public.puede(p_tienda, 'pedidos_config') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_config is not null and (jsonb_typeof(p_config) <> 'object' or length(p_config::text) > 30000) then raise exception 'config_invalida' using errcode = 'P0001'; end if;
  if p_mensajes is not null and (jsonb_typeof(p_mensajes) <> 'object' or length(p_mensajes::text) > 20000) then raise exception 'mensajes_invalidos' using errcode = 'P0001'; end if;
  update public.tiendas set pedido_config = coalesce(p_config, pedido_config), mensajes_pedido = coalesce(p_mensajes, mensajes_pedido)
   where id = p_tienda returning * into t;
  return json_build_object('pedido_config', t.pedido_config, 'mensajes_pedido', t.mensajes_pedido);
end $$;

-- ---------- 4) Movimientos de pedidos para el Historial ----------
create or replace function public.tienda_movimientos_pedidos(p_tienda uuid, p_desde timestamptz, p_hasta timestamptz default now())
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(x order by x.t desc) from (
    select p.id, p.modo, p.total, p.cliente_nombre as cliente, h->>'e' as e, h->>'p' as p, h->>'por' as por, (h->>'t')::timestamptz as t
      from public.pedidos p cross join lateral jsonb_array_elements(coalesce(p.historial, '[]'::jsonb)) h
     where p.tienda_id = p_tienda and p.codigo is not null
       and coalesce(p.actualizado, p.creado) >= p_desde and p.creado < coalesce(p_hasta, now())
       and jsonb_typeof(h) = 'object' and (h->>'t') is not null
       and (h->>'t')::timestamptz >= p_desde and (h->>'t')::timestamptz < coalesce(p_hasta, now())
     order by (h->>'t')::timestamptz desc limit 600) x), '[]'::json);
end $$;

-- ---------- 5) Campaña de venta: cobro de mensualidad apagado por ahora ----------
alter table public.ajustes add column if not exists cobro boolean not null default false;
create or replace function public.plataforma_cobro() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select cobro from public.ajustes limit 1), false)
$$;
-- Con el cobro apagado nadie está en plan Gratis: todo incluido y sin límite de productos
create or replace function public.plan_gratis(p jsonb) returns boolean
language sql stable set search_path = public as $$
  select public.plataforma_cobro() and case coalesce(p->>'tipo', 'prueba')
    when 'gratis' then true
    when 'pago' then coalesce((p->>'hasta')::timestamptz < now(), false)
    else coalesce((p->>'prueba_hasta')::timestamptz < now(), false) end
$$;
create or replace function public.super_cobro(p_on boolean) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.es_super() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not exists (select 1 from public.ajustes) then insert into public.ajustes default values; end if;
  update public.ajustes set cobro = coalesce(p_on, false), actualizado = now();
  return public.plataforma_cobro();
end $$;

-- ---------- 6) Permisos de ejecución ----------
revoke execute on function public.super_cobro(boolean) from public, anon;
grant execute on function public.super_cobro(boolean) to authenticated;
grant execute on function public.plataforma_cobro() to anon, authenticated;
revoke execute on function public.premio_pct(public.tiendas) from public, anon, authenticated;
revoke execute on function public.mascota_premio(text, text, text, boolean) from public;
revoke execute on function public.mascota_premio_usar(text, text, text, text, text) from public;
revoke execute on function public.caja_buscar(uuid, text) from public, anon;
revoke execute on function public.caja_canjear_premio(uuid) from public, anon;
revoke execute on function public.tienda_premios(uuid) from public, anon;
revoke execute on function public.tienda_pedidos_cfg(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.tienda_movimientos_pedidos(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.mascota_premio(text, text, text, boolean) to anon, authenticated;
grant execute on function public.mascota_premio_usar(text, text, text, text, text) to anon, authenticated;
grant execute on function public.caja_buscar(uuid, text) to authenticated;
grant execute on function public.caja_canjear_premio(uuid) to authenticated;
grant execute on function public.tienda_premios(uuid) to authenticated;
grant execute on function public.tienda_pedidos_cfg(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.tienda_movimientos_pedidos(uuid, timestamptz, timestamptz) to authenticated;

notify pgrst, 'reload schema';
