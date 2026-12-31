-- 37: Abrir un menú ya no comparte los datos del cliente con la tienda
--  Necesita la 18 y la 34. Se puede correr más de una vez.
--
--  Antes, cuenta_lealtad() llamaba a cliente_de_cuenta(): con solo abrir el menú de una tienda con la cuenta iniciada,
--  la tienda recibía nombre y celular, y quedaba anotado un aviso de privacidad que nadie había aceptado.
--  Ahora solo lee. La tienda recibe al cliente cuando hace un pedido (pedido_lealtad, registrar_pedido2_cupon)
--  o cuando se registra para su regalo (cuenta_registro_regalo). El menú ya acepta la respuesta vacía.
create or replace function public.cuenta_lealtad(p_token text, p_slug text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public.cuenta_de_token(p_token); t public.tiendas; a public.cuentas_clientes; cid uuid;
begin
  if v is null then return null; end if;
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null or not public.tienda_fun(t, 'regalos') then return null; end if;
  select * into a from public.cuentas_clientes where id = v;
  select id into cid from public.clientes
   where tienda_id = t.id and (cuenta_id = v or celular = public.tel_mx(a.celular) or celular = a.celular)
   order by coalesce(cuenta_id = v, false) desc, creado limit 1;
  if cid is null then return null; end if;
  return (select json_build_object('tarjeta', c.codigo, 'visitas', (select count(*) from public.visitas x where x.cliente_id = c.id),
    'para_cortesia', t.visitas_para_cortesia, 'cortesia', t.cortesia,
    'cupones', coalesce((select json_agg(json_build_object('tipo', u.tipo, 'descripcion', u.descripcion, 'codigo', u.codigo, 'vence', u.vence) order by u.creado)
                from public.cupones u where u.cliente_id = c.id and u.canjeado_en is null and (u.vence is null or u.vence >= current_date)), '[]'::json))
    from public.clientes c where c.id = cid);
end $$;
