-- 34: Visitas por número de celular y buscar clientes por nombre en Caja → Regalos
--  Necesita la 13, 18, 20 y 21. Se puede correr más de una vez.
--  * cliente_de_tel(): busca o crea el cliente de la tienda por su celular (sin cuenta).
--  * pedido_lealtad (trigger): al entregarse un pedido cuenta la visita aunque el cliente no tenga cuenta,
--      usando el celular del pedido (también los de "Tomar pedido" cuando se anota el teléfono).
--      Sigue el mismo límite de siempre: máximo una visita cada 2 horas, y la cortesía cuando toca.
--  * cliente_de_cuenta(): si el cliente se registra después con ese mismo número, se queda con las visitas
--      que ya llevaba (ya se ligaba por celular) y ahora también recibe su regalo de bienvenida si no lo tenía.
--  * caja_buscar(): además de cupón, tarjeta o celular, busca por nombre. Si hay varios, regresa la lista.
--  * caja_cliente(): abre la ficha de un cliente de esa lista.

-- ---------- 1) Cliente por celular ----------
create or replace function public.tel_mx(p_tel text) returns text
language sql immutable set search_path = public as $$
  select case when length(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g')) >= 10
              then '52' || right(regexp_replace(p_tel, '\D', '', 'g'), 10) end
$$;

create or replace function public.cliente_de_tel(p_tienda uuid, p_tel text, p_nombre text default null) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; cel text := public.tel_mx(p_tel); cid uuid;
begin
  if cel is null then return null; end if;
  select * into t from public.tiendas where id = p_tienda;
  if t.id is null or not public.tienda_fun(t, 'regalos') then return null; end if;
  select id into cid from public.clientes where tienda_id = t.id and celular = cel order by creado limit 1;
  if cid is not null then return cid; end if;
  insert into public.clientes (tienda_id, celular, nombre, codigo, acepta_promos)
  values (t.id, cel, left(coalesce(nullif(btrim(p_nombre), ''), 'Cliente'), 60), public.codigo_aleatorio(10), false)
  returning id into cid;
  return cid;
end $$;
revoke execute on function public.cliente_de_tel(uuid, text, text) from public, anon, authenticated;

-- ---------- 2) Al entregarse, la visita cuenta por cuenta o por celular ----------
create or replace function public.pedido_lealtad() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; t public.tiendas; n int;
begin
  if tg_op = 'INSERT' then
    if new.cuenta_id is not null then perform public.cliente_de_cuenta(new.tienda_id, new.cuenta_id); end if;
    return new;
  end if;
  if new.estado = 'entregado' and old.estado is distinct from 'entregado' then
    if new.cuenta_id is not null then
      cid := public.cliente_de_cuenta(new.tienda_id, new.cuenta_id);
    else
      cid := public.cliente_de_tel(new.tienda_id, new.cliente_tel,
               case when new.cliente_nombre in ('Mostrador') or new.cliente_nombre like 'Mesa %' then null else new.cliente_nombre end);
    end if;
    if cid is null or exists (select 1 from public.visitas where cliente_id = cid and creado > now() - interval '2 hours') then return new; end if;
    select * into t from public.tiendas where id = new.tienda_id;
    insert into public.visitas (tienda_id, cliente_id, registrada_por) values (new.tienda_id, cid, auth.uid());
    select count(*) into n from public.visitas where cliente_id = cid;
    if t.visitas_para_cortesia is not null and t.visitas_para_cortesia > 0 and coalesce(btrim(t.cortesia), '') <> '' and n % t.visitas_para_cortesia = 0 then
      insert into public.cupones (tienda_id, cliente_id, tipo, descripcion, codigo, vence)
      values (t.id, cid, 'cortesia', t.cortesia, public.codigo_aleatorio(6), current_date + 60);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists pedido_lealtad on public.pedidos;
create trigger pedido_lealtad after insert or update of estado on public.pedidos for each row execute function public.pedido_lealtad();

-- ---------- 3) Al registrarse con ese número, se queda con sus visitas ----------
create or replace function public.cliente_de_cuenta(p_tienda uuid, p_cuenta uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; a public.cuentas_clientes; cli public.clientes;
begin
  select * into t from public.tiendas where id = p_tienda;
  select * into a from public.cuentas_clientes where id = p_cuenta;
  if t.id is null or a.id is null or not public.tienda_fun(t, 'regalos') then return null; end if;
  select * into cli from public.clientes where tienda_id = t.id and (cuenta_id = a.id or celular = public.tel_mx(a.celular) or celular = a.celular)
   order by coalesce(cuenta_id = a.id, false) desc, creado limit 1;
  if cli.id is not null then
    if cli.cuenta_id is null then
      -- Era un cliente solo por celular: ahora es de la cuenta, con todas sus visitas.
      update public.clientes set cuenta_id = a.id,
             nombre = case when nombre = 'Cliente' then left(coalesce(nullif(btrim(a.nombre), ''), nombre), 60) else nombre end
       where id = cli.id;
      if not exists (select 1 from public.consentimientos where cliente_id = cli.id and tipo = 'aviso_privacidad') then
        insert into public.consentimientos (tienda_id, cliente_id, tipo, aceptado, version, origen)
        values (t.id, cli.id, 'aviso_privacidad', true, coalesce(t.aviso_version, '1'), 'cuenta');
      end if;
      if coalesce(btrim(t.regalo_bienvenida), '') <> ''
         and not exists (select 1 from public.cupones where cliente_id = cli.id and tipo = 'bienvenida') then
        insert into public.cupones (tienda_id, cliente_id, tipo, descripcion, codigo, vence)
        values (t.id, cli.id, 'bienvenida', t.regalo_bienvenida, public.codigo_aleatorio(6), current_date + 30);
      end if;
    end if;
    return cli.id;
  end if;
  insert into public.clientes (tienda_id, celular, nombre, codigo, acepta_promos, cuenta_id)
  values (t.id, a.celular, left(coalesce(nullif(btrim(a.nombre), ''), 'Cliente'), 60), public.codigo_aleatorio(10), false, a.id)
  returning * into cli;
  insert into public.consentimientos (tienda_id, cliente_id, tipo, aceptado, version, origen)
  values (t.id, cli.id, 'aviso_privacidad', true, coalesce(t.aviso_version, '1'), 'cuenta');
  if coalesce(btrim(t.regalo_bienvenida), '') <> '' then
    insert into public.cupones (tienda_id, cliente_id, tipo, descripcion, codigo, vence)
    values (t.id, cli.id, 'bienvenida', t.regalo_bienvenida, public.codigo_aleatorio(6), current_date + 30);
  end if;
  return cli.id;
end $$;

-- ---------- 4) Caja → Regalos: buscar también por nombre ----------
create or replace function public.caja_buscar(p_tienda uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare txt text := upper(regexp_replace(coalesce(p_texto, ''), '[^A-Za-z0-9]', '', 'g'));
        nom text := btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g'));
        u public.premios_mascota; r json; lista json; n int; uno uuid;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into u from public.premios_mascota where tienda_id = p_tienda and codigo = txt;
  if found then
    return json_build_object('encontrado', true, 'cliente', null, 'cupon', null, 'premio',
      public.premio_json(u) || jsonb_build_object('id', u.id, 'creado', u.creado, 'canjeado_en', u.canjeado_en, 'pedido_id', u.pedido_id));
  end if;
  if length(txt) >= 4 then
    r := public.caja_buscar_base(p_tienda, p_texto);
    if (r->>'encontrado')::boolean then return r; end if;
  end if;
  -- Por nombre (al menos 3 letras)
  if length(nom) < 3 or nom !~ '[[:alpha:]]' then
    if length(txt) < 4 then raise exception 'texto_corto' using errcode = 'P0001'; end if;
    return json_build_object('encontrado', false);
  end if;
  select count(*), min(c.id::text)::uuid into n, uno from public.clientes c
   where c.tienda_id = p_tienda and translate(lower(c.nombre), 'áéíóúüñ', 'aeiouun') like '%' || translate(lower(replace(replace(nom, '%', ''), '_', '')), 'áéíóúüñ', 'aeiouun') || '%';
  if n = 0 then return json_build_object('encontrado', false); end if;
  if n = 1 then
    perform public.dar_cupon_cumple(uno);
    return json_build_object('encontrado', true, 'cupon', null, 'cliente', public.ficha_caja(uno));
  end if;
  select json_agg(x) into lista from (
    select c.id, c.nombre, right(c.celular, 4) as tel4,
           (select count(*) from public.visitas v where v.cliente_id = c.id) as visitas
      from public.clientes c
     where c.tienda_id = p_tienda and translate(lower(c.nombre), 'áéíóúüñ', 'aeiouun') like '%' || translate(lower(replace(replace(nom, '%', ''), '_', '')), 'áéíóúüñ', 'aeiouun') || '%'
     order by c.nombre limit 20) x;
  return json_build_object('encontrado', false, 'varios', lista, 'total', n);
end $$;

create or replace function public.caja_cliente(p_cliente uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c public.clientes;
begin
  select * into c from public.clientes where id = p_cliente;
  if not found or not public.es_miembro(c.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform public.dar_cupon_cumple(c.id);
  return json_build_object('encontrado', true, 'cupon', null, 'cliente', public.ficha_caja(c.id));
end $$;

revoke execute on function public.caja_buscar(uuid, text) from public, anon;
grant execute on function public.caja_buscar(uuid, text) to authenticated;
revoke execute on function public.caja_cliente(uuid) from public, anon;
grant execute on function public.caja_cliente(uuid) to authenticated;

notify pgrst, 'reload schema';
