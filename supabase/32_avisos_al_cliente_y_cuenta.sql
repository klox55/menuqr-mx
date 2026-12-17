-- 32: Avisos al cliente en cada cambio de su pedido, etiqueta "Con cuenta / Sin cuenta" y la mascota en el seguimiento
--  Necesita las migraciones 22 (avisos push) y 28. Se puede correr más de una vez.
--  * push_clientes: el celular del cliente que tocó "Activar avisos" en su link de seguimiento (solo para ese pedido).
--  * Cuando la tienda cambia el estado del pedido, la base le pide a la función avisar-pedido que le mande el aviso.
--  * tienda_pedido: ahora dice si el cliente pidió con cuenta y cuántos pedidos lleva en la tienda (por cuenta o teléfono).
--  * pedido_ver: ahora trae la mascota de la tienda (para que guíe al cliente la primera vez).
--  Después de correr esto, vuelve a publicar la función avisar-pedido (trae el aviso nuevo para el cliente).

-- ---------- 1) Celulares de clientes con avisos ----------
create table if not exists public.push_clientes (
  id         bigint generated always as identity primary key,
  pedido_id  bigint not null references public.pedidos(id) on delete cascade,
  endpoint   text not null check (char_length(endpoint) <= 1000),
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  creado     timestamptz not null default now(),
  unique (pedido_id, endpoint)
);
create index if not exists push_clientes_pedido_idx on public.push_clientes (pedido_id);
alter table public.push_clientes enable row level security;
revoke all on table public.push_clientes from anon, authenticated;

-- El cliente guarda su celular para ESTE pedido (con el código secreto del link de seguimiento)
create or replace function public.pedido_push_guardar(p_codigo text, p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  select id into v_id from public.pedidos
   where codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$'
     and estado not in ('entregado', 'cancelado') and creado > now() - interval '3 days';
  if v_id is null then raise exception 'pedido_no_encontrado' using errcode = 'P0001'; end if;
  if p_endpoint !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if (select count(*) from public.push_clientes where pedido_id = v_id) >= 5 then
    delete from public.push_clientes where id in (select id from public.push_clientes where pedido_id = v_id order by creado limit 1);
  end if;
  insert into public.push_clientes (pedido_id, endpoint, p256dh, auth) values (v_id, p_endpoint, p_p256dh, p_auth)
  on conflict (pedido_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke execute on function public.pedido_push_guardar(text, text, text, text) from public;
grant execute on function public.pedido_push_guardar(text, text, text, text) to anon, authenticated;

create or replace function public.pedido_push_quitar(p_codigo text, p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_clientes c using public.pedidos p
   where c.pedido_id = p.id and p.codigo = p_codigo and p_codigo ~ '^[A-Za-z0-9]{16,32}$' and c.endpoint = p_endpoint;
$$;
revoke execute on function public.pedido_push_quitar(text, text) from public;
grant execute on function public.pedido_push_quitar(text, text) to anon, authenticated;

-- ---------- 2) Disparar el aviso al cliente cuando cambia el estado ----------
create or replace function public.push_trg_estado_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.push_config;
begin
  if new.estado is not distinct from old.estado or new.estado = 'nuevo' then return null; end if;
  if not exists (select 1 from public.push_clientes where pedido_id = new.id) then return null; end if;
  select * into c from public.push_config where id;
  if c.url is null then return null; end if;
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('tipo', 'estado', 'tienda_id', new.tienda_id, 'pedido_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aviso-secreto', c.secreto),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  raise warning 'push_trg_estado_cliente: %', sqlerrm;   -- un aviso fallido nunca detiene el cambio de estado
  return null;
end $$;
revoke execute on function public.push_trg_estado_cliente() from public, anon, authenticated;

drop trigger if exists push_estado_cliente on public.pedidos;
create trigger push_estado_cliente after update of estado on public.pedidos
  for each row execute function public.push_trg_estado_cliente();

-- ---------- 3) Detalle del pedido en el panel: ¿con cuenta? ¿cuántos pedidos lleva? ----------
create or replace function public.tienda_pedido(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.tienda_pedido_base(p_id); p public.pedidos; tel text; n int; total int;
begin
  if r is null then return r; end if;
  select * into p from public.pedidos where id = p_id;
  tel := nullif(regexp_replace(coalesce(p.cliente_tel, ''), '\D', '', 'g'), '');
  if tel is not null and length(tel) > 10 then tel := right(tel, 10); end if;
  -- Pedidos de esta misma persona en la tienda: misma cuenta o mismo celular (los cancelados no cuentan)
  select count(*) filter (where x.creado <= p.creado), count(*) into n, total
    from public.pedidos x
   where x.tienda_id = p.tienda_id and x.codigo is not null and x.estado <> 'cancelado'
     and ((p.cuenta_id is not null and x.cuenta_id = p.cuenta_id)
          or (tel is not null and right(regexp_replace(coalesce(x.cliente_tel, ''), '\D', '', 'g'), 10) = tel));
  return (r::jsonb || jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento, 'programado', p.programado, 'propina', p.propina,
    'con_cuenta', p.cuenta_id is not null,
    'num_pedido', case when p.cuenta_id is null and tel is null then null else greatest(n, 1) end,
    'pedidos_cliente', case when p.cuenta_id is null and tel is null then null else greatest(total, 1) end,
    'avisos_cliente', exists (select 1 from public.push_clientes where pedido_id = p.id)))::json;
end $$;
revoke execute on function public.tienda_pedido(bigint) from public, anon;
grant execute on function public.tienda_pedido(bigint) to authenticated;

-- ---------- 4) Seguimiento: la mascota de la tienda y si se pueden prender avisos ----------
create or replace function public.pedido_ver(p_codigo text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r json := public.pedido_ver_base(p_codigo);
begin
  if r is null or (r->>'id') is null then return r; end if;
  return (r::jsonb || (select jsonb_build_object('cupon', p.cupon, 'descuento', p.descuento, 'programado', p.programado, 'propina', p.propina,
                         'mascota', case when coalesce(t.funciones->>'mascota', 'true') <> 'false'
                                           and not coalesce(t.preferencias->'off' ? 'mascota', false) then t.mascota end,
                         'avisos', exists (select 1 from public.push_config c where c.id and c.url is not null and c.vapid is not null))
                       from public.pedidos p join public.tiendas t on t.id = p.tienda_id where p.codigo = p_codigo))::json;
end $$;
revoke execute on function public.pedido_ver(text) from public;
grant execute on function public.pedido_ver(text) to anon, authenticated;
