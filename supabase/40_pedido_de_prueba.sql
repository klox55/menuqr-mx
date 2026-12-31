-- 40: Pedido de prueba
--  Se puede correr más de una vez. No cambia pedidos ni tiendas que ya existen.
--  * El dueño (o quien atiende pedidos) hace un pedido de mentira con un producto suyo: entra a Pedidos y Preparación,
--    se avanza paso a paso y se ve el seguimiento como lo ve el cliente. Siempre dice PRUEBA.
--  * No cuenta en ventas, corte, clientes, estadísticas, populares, cupones, lealtad, encuestas ni en los pedidos del periodo gratis,
--    no usa un número de pedido y no se puede mandar a un repartidor.
--  * Se puede repetir: cada prueba nueva borra la anterior de esa misma tienda (solo borra las marcadas como prueba).

alter table public.pedidos add column if not exists prueba boolean not null default false;

-- Lo que suma o cuenta lee de aquí: los mismos pedidos, sin las pruebas
create or replace view public.pedidos_reales with (security_invoker = true) as select * from public.pedidos where not prueba;
revoke all on public.pedidos_reales from public, anon, authenticated;

do $$
declare f record; d text; n text;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.prokind = 'f' and p.proname in
      ('tienda_corte', 'clientes_pedidos', 'super_clientes', 'pedidos_prueba', 'tienda_prueba', 'mascota_populares',
       'tienda_pedidos_buscar', 'pedidos_tablero_sin_numero')
  loop
    d := pg_get_functiondef(f.oid);
    n := regexp_replace(d, '((?:from|join)\s+)public\.pedidos\M', '\1public.pedidos_reales', 'gi');
    if n <> d then execute n; end if;
  end loop;
end $$;

-- El número de pedido es solo para los reales
create or replace function public.pedido_numero() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.prueba then new.numero := null; return new; end if;
  if new.codigo is null or new.numero is not null then return new; end if;
  -- Un candado por tienda: si llegan dos pedidos al mismo tiempo, uno espera al otro y no se repite el número
  perform pg_advisory_xact_lock(hashtextextended('pedido_numero:' || new.tienda_id::text, 0));
  select coalesce(max(numero), 0) + 1 into new.numero from public.pedidos where tienda_id = new.tienda_id;
  return new;
end $$;

-- Todas las pantallas de pedidos ya piden el número aquí; ahora también reciben si es prueba
create or replace function public.con_numero(j jsonb) returns jsonb
language sql set search_path = public as $$
  select case when jsonb_typeof(j) = 'object' and (j->>'id') ~ '^[0-9]{1,18}$'
              then j || coalesce((select jsonb_build_object('numero', p.numero) || case when p.prueba then '{"prueba":true}'::jsonb else '{}'::jsonb end
                                    from public.pedidos p where p.id = (j->>'id')::bigint), jsonb_build_object('numero', null))
              else j end
$$;

-- Una prueba nunca sale a un repartidor ni deja calificación
create or replace function public.pedido_prueba_limites() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.prueba <> new.prueba then new.prueba := old.prueba; end if;
  if new.prueba then new.repartidor_clave := null; end if;
  return new;
end $$;
drop trigger if exists pedido_prueba_limites on public.pedidos;
create trigger pedido_prueba_limites before insert or update on public.pedidos for each row execute function public.pedido_prueba_limites();

create or replace function public.prueba_no_se_califica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.pedidos where id = new.pedido_id and prueba) then return null; end if;
  return new;
end $$;
drop trigger if exists prueba_no_se_califica on public.encuestas;
create trigger prueba_no_se_califica before insert on public.encuestas for each row execute function public.prueba_no_se_califica();
drop trigger if exists prueba_no_se_califica on public.resenas;
create trigger prueba_no_se_califica before insert on public.resenas for each row execute function public.prueba_no_se_califica();

create or replace function public.tienda_pedido_prueba(p_tienda uuid) returns json
language plpgsql security definer set search_path = public as $$
declare t public.tiendas; v_id bigint; cod text; its jsonb; tot numeric;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into t from public.tiendas where id = p_tienda;
  if t.funciones->'prueba' = 'false'::jsonb then raise exception 'apagado' using errcode = 'P0001'; end if;
  select jsonb_build_array(jsonb_build_object('nombre', p.nombre->>'es', 'cant', 1, 'precio', p.precio)), p.precio into its, tot
    from public.platillos p where p.tienda_id = p_tienda and p.disponible order by p.orden, p.id limit 1;
  if its is null then raise exception 'sin_productos' using errcode = 'P0001'; end if;
  delete from public.pedidos where tienda_id = p_tienda and prueba;
  cod := encode(extensions.gen_random_bytes(12), 'hex');
  perform set_config('menuqr.manual', '', true);   -- como un pedido de un cliente: también prueba el aviso al celular
  insert into public.pedidos (tienda_id, modo, total, piezas, codigo, estado, detalle, cliente_nombre, notas, prueba)
  values (p_tienda, 'recoger', tot, 1, cod, 'nuevo', its, 'Cliente de prueba', 'PEDIDO DE PRUEBA: no se prepara ni se cobra', true)
  returning id into v_id;
  return json_build_object('id', v_id, 'codigo', cod);
end $$;

revoke execute on function public.tienda_pedido_prueba(uuid), public.pedido_prueba_limites(), public.prueba_no_se_califica() from public, anon, authenticated;
grant execute on function public.tienda_pedido_prueba(uuid) to authenticated;
