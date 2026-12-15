-- 21: Ocultar o borrar encuestas recientes, y premio de la mascota configurable
--  Necesita la migración 20. Se puede correr más de una vez.
--  * Premio de la mascota: además de % de descuento puede ser un producto gratis o un 2x1 en un producto
--    (tiendas.mascota.premio = { on, tipo: descuento|producto|2x1, pct, pid })
--  * encuestas.oculta: la encuesta no cuenta en el promedio ni sale en la lista (se puede volver a mostrar)
--  * tienda_encuesta_ocultar / tienda_encuesta_borrar / tienda_resena_borrar: solo el dueño
--  * tienda_opiniones: el resumen ya no cuenta las ocultas y la lista trae el campo oculta

alter table public.encuestas add column if not exists oculta boolean not null default false;

create or replace function public.tienda_opiniones(p_tienda uuid, p_dias integer default 90)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare desde timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_dias, 90), 3650)));
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return json_build_object(
    'resumen', (select json_build_object('n', count(*), 'prom', round(avg(estrellas), 1), 'sabor', round(avg(sabor), 1),
                  'tiempo', round(avg(tiempo), 1), 'atencion', round(avg(atencion), 1),
                  'bajas', count(*) filter (where estrellas <= 2),
                  'estrellas', json_build_array(count(*) filter (where estrellas = 1), count(*) filter (where estrellas = 2),
                     count(*) filter (where estrellas = 3), count(*) filter (where estrellas = 4), count(*) filter (where estrellas = 5)))
                from public.encuestas where tienda_id = p_tienda and creado >= desde and not oculta),
    'ocultas', (select count(*) from public.encuestas where tienda_id = p_tienda and creado >= desde and oculta),
    'encuestas', coalesce((select json_agg(x order by x.creado desc) from (
        select e.id, e.pedido_id, e.estrellas, e.sabor, e.tiempo, e.atencion, e.comentario, e.creado, e.oculta, p.cliente_nombre as nombre, p.cliente_tel as tel
        from public.encuestas e join public.pedidos p on p.id = e.pedido_id
        where e.tienda_id = p_tienda and e.creado >= desde order by e.creado desc limit 80) x), '[]'::json),
    'productos', coalesce((select json_agg(x order by x.prom desc, x.n desc) from (
        select r.platillo_id, coalesce(pl.nombre->>'es', pl.nombre#>>'{}') as nombre, round(avg(r.estrellas), 1) as prom, count(*) as n
        from public.resenas r join public.platillos pl on pl.id = r.platillo_id
        where r.tienda_id = p_tienda and not r.oculta group by r.platillo_id, pl.nombre) x), '[]'::json),
    'resenas', coalesce((select json_agg(x order by x.creado desc) from (
        select r.id, r.platillo_id, coalesce(pl.nombre->>'es', pl.nombre#>>'{}') as producto, r.opcion, r.estrellas, r.comentario, r.nombre, r.oculta, r.creado
        from public.resenas r join public.platillos pl on pl.id = r.platillo_id
        where r.tienda_id = p_tienda and r.creado >= desde order by r.creado desc limit 80) x), '[]'::json));
end $$;

create or replace function public.tienda_encuesta_ocultar(p_id bigint, p_oculta boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_tienda uuid;
begin
  select tienda_id into v_tienda from public.encuestas where id = p_id;
  if v_tienda is null or not public.es_miembro(v_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.encuestas set oculta = coalesce(p_oculta, true) where id = p_id;
end $$;

create or replace function public.tienda_encuesta_borrar(p_id bigint)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_tienda uuid;
begin
  select tienda_id into v_tienda from public.encuestas where id = p_id;
  if v_tienda is null or not public.es_miembro(v_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from public.encuestas where id = p_id;
end $$;

create or replace function public.tienda_resena_borrar(p_id bigint)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_tienda uuid;
begin
  select tienda_id into v_tienda from public.resenas where id = p_id;
  if v_tienda is null or not public.es_miembro(v_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from public.resenas where id = p_id;
end $$;

revoke execute on function public.tienda_encuesta_ocultar(bigint, boolean) from public, anon;
revoke execute on function public.tienda_encuesta_borrar(bigint) from public, anon;
revoke execute on function public.tienda_resena_borrar(bigint) from public, anon;
grant execute on function public.tienda_encuesta_ocultar(bigint, boolean) to authenticated;
grant execute on function public.tienda_encuesta_borrar(bigint) to authenticated;
grant execute on function public.tienda_resena_borrar(bigint) to authenticated;

-- ---------- Premio de la mascota: descuento, producto gratis o 2x1 ----------
alter table public.premios_mascota add column if not exists tipo text not null default 'descuento';
alter table public.premios_mascota add column if not exists platillo_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'premios_mascota_tipo_chk') then
    alter table public.premios_mascota add constraint premios_mascota_tipo_chk check (tipo in ('descuento','producto','2x1'));
  end if;
end $$;

-- Datos del premio para mostrarlo (nombre del producto si aplica)
create or replace function public.premio_json(u public.premios_mascota) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('codigo', u.codigo, 'pct', u.pct, 'tipo', u.tipo, 'pid', u.platillo_id,
    'producto', (select coalesce(p.nombre->>'es', p.nombre#>>'{}') from public.platillos p where p.id = u.platillo_id),
    'vence', u.vence, 'usado', u.canjeado_en is not null, 'vencido', u.vence is not null and u.vence < public.hoy_mx())
$$;
revoke execute on function public.premio_json(public.premios_mascota) from public, anon, authenticated;

create or replace function public.mascota_premio(p_slug text, p_dispositivo text, p_token text default null, p_crear boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; v_cuenta uuid; dis text := left(nullif(btrim(coalesce(p_dispositivo, '')), ''), 40);
        u public.premios_mascota; v_pct int; v_tipo text; v_pid uuid; cod text; i int := 0;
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
    if (select count(*) from public.premios_mascota where tienda_id = t.id and creado > now() - interval '1 day') >= 300 then return null; end if;
    v_tipo := coalesce(t.mascota->'premio'->>'tipo', 'descuento');
    if v_tipo not in ('descuento','producto','2x1') then v_tipo := 'descuento'; end if;
    if v_tipo <> 'descuento' then
      select p.id into v_pid from public.platillos p
       where p.tienda_id = t.id and p.disponible is not false
         and p.id::text = coalesce(t.mascota->'premio'->>'pid', '');
      if v_pid is null then v_tipo := 'descuento'; end if;  -- el producto ya no existe: queda como descuento
    end if;
    loop
      cod := 'M' || public.codigo_aleatorio(5); i := i + 1;
      exit when not exists (select 1 from public.premios_mascota where tienda_id = t.id and codigo = cod)
            and not exists (select 1 from public.cupones where tienda_id = t.id and codigo = cod);
      if i > 20 then return null; end if;
    end loop;
    insert into public.premios_mascota (tienda_id, codigo, pct, tipo, platillo_id, dispositivo, cuenta_id, vence)
    values (t.id, cod, v_pct, v_tipo, v_pid, dis, v_cuenta, public.hoy_mx() + 30)
    on conflict do nothing returning * into u;
    if u.id is null then return null; end if;
    return (public.premio_json(u) || jsonb_build_object('nuevo', true))::json;
  end if;
  if v_cuenta is not null and u.cuenta_id is null then
    update public.premios_mascota set cuenta_id = v_cuenta where id = u.id
       and not exists (select 1 from public.premios_mascota x where x.tienda_id = t.id and x.cuenta_id = v_cuenta);
  end if;
  return (public.premio_json(u) || jsonb_build_object('nuevo', false))::json;
end $$;

create or replace function public.caja_buscar(p_tienda uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare txt text := upper(regexp_replace(coalesce(p_texto, ''), '[^A-Za-z0-9]', '', 'g')); u public.premios_mascota;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into u from public.premios_mascota where tienda_id = p_tienda and codigo = txt;
  if found then
    return json_build_object('encontrado', true, 'cliente', null, 'cupon', null, 'premio',
      public.premio_json(u) || jsonb_build_object('id', u.id, 'creado', u.creado, 'canjeado_en', u.canjeado_en, 'pedido_id', u.pedido_id));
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
  return public.premio_json(u)::json;
end $$;

revoke execute on function public.mascota_premio(text, text, text, boolean) from public;
grant execute on function public.mascota_premio(text, text, text, boolean) to anon, authenticated;
revoke execute on function public.caja_buscar(uuid, text) from public, anon;
grant execute on function public.caja_buscar(uuid, text) to authenticated;
revoke execute on function public.caja_canjear_premio(uuid) from public, anon;
grant execute on function public.caja_canjear_premio(uuid) to authenticated;

notify pgrst, 'reload schema';
