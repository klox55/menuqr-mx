-- 33: Cupón en "Tomar pedido" (panel → Pedidos → ➕ Tomar pedido)
--  Necesita la 24, 27, 28 y 30. Se puede correr más de una vez. (La 32 es de otro cambio; esta no depende de ella.)
--  * tienda_cupones_caja(): cupones que se pueden usar hoy, para la lista de Tomar pedido.
--      Lo puede ver quien toma pedidos (dueño, caja, súper admin), aunque no tenga permiso de Promociones.
--  * tienda_pedido_manual_cupon(): igual que tienda_pedido_manual, pero aplica el cupón:
--      revisa que esté activo, en fechas y con la compra mínima; calcula el descuento aquí (no se confía en el navegador),
--      guarda el uso (cuenta para el límite total del cupón, igual que si lo usara un cliente) y deja en el pedido el cupón,
--      el descuento y el total ya con descuento. Si se cancela el pedido, el uso se devuelve solo (migración 24).
--  * Los cupones de "envío gratis" no aplican aquí (en Tomar pedido no se cobra envío).

create or replace function public.tienda_cupones_caja(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return coalesce((select json_agg(json_build_object('codigo', c.codigo, 'tipo', c.tipo, 'valor', c.valor, 'minimo', c.minimo,
      'descripcion', c.descripcion) order by c.codigo)
    from public.codigos_descuento c
    where c.tienda_id = p_tienda and c.tipo in ('pct', 'monto') and public.codigo_motivo(c, null, null) is null), '[]'::json);
end $$;

create or replace function public.tienda_pedido_manual_cupon(p_tienda uuid, p_datos jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_datos, '{}'::jsonb); cod text := upper(btrim(coalesce(p_datos->>'cupon', '')));
        c public.codigos_descuento; mot text; sub numeric := 0; des numeric := 0; res json; pid bigint;
begin
  if not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if cod = '' then return public.tienda_pedido_manual(p_tienda, d - 'cupon'); end if;
  select * into c from public.codigos_descuento where tienda_id = p_tienda and codigo = cod for update;
  if c.id is null then raise exception 'cupon_no_existe' using errcode = 'P0001'; end if;
  if c.tipo not in ('pct', 'monto') then raise exception 'cupon_solo_domicilio' using errcode = 'P0001'; end if;
  mot := public.codigo_motivo(c, null, null);
  if mot is not null then raise exception 'cupon_%', mot using errcode = 'P0001'; end if;
  if (d->>'total') ~ '^[0-9]+(\.[0-9]+)?$' then sub := least((d->>'total')::numeric, 100000); end if;
  if c.minimo is not null and sub < c.minimo then raise exception 'cupon_minimo' using errcode = 'P0001'; end if;
  des := case c.tipo when 'pct' then round(sub * least(c.valor, 100) / 100, 2) else least(c.valor, sub) end;
  res := public.tienda_pedido_manual(p_tienda, d - 'cupon');
  pid := (res->>'id')::bigint;
  insert into public.codigos_usos (codigo_id, pedido_id, cuenta_id, dispositivo, descuento) values (c.id, pid, null, 'panel', des);
  update public.pedidos set cupon = c.codigo, descuento = des, total = greatest(coalesce(total, sub) - des, 0) where id = pid;
  return json_build_object('id', pid, 'codigo', res->>'codigo', 'descuento', des);
end $$;

revoke execute on function public.tienda_cupones_caja(uuid) from public, anon;
grant execute on function public.tienda_cupones_caja(uuid) to authenticated;
revoke execute on function public.tienda_pedido_manual_cupon(uuid, jsonb) from public, anon;
grant execute on function public.tienda_pedido_manual_cupon(uuid, jsonb) to authenticated;
