-- =====================================================================
-- 18) Historial de estados de cada pedido, cuentas de caja con permisos,
--     clientes con cuenta inscritos solos al programa de lealtad y
--     "Mis pedidos" para clientes con cuenta.
--
--  * pedidos.historial: [{e: "aceptado", t, por}] y [{p: "confirmado", t, por}]
--    Se llena solo con un trigger cada vez que cambia el estado o el pago.
--  * miembros.permisos: lo que puede hacer una cuenta de caja.
--      pedidos, caja, clientes, opiniones, stats   (ver y atender)
--      precios   cambiar precios y productos agotados
--      productos crear, editar y borrar productos, categorías y opciones
--      promos    ofertas, paquetes y 2x1
--    El dueño puede todo. La base de datos bloquea lo que no tenga permitido.
--  * invitaciones: el dueño agrega a su cajero con su correo; cuando esa
--    persona entra (o crea su cuenta) con ese correo, queda ligada a la tienda.
--  * Cliente con cuenta: al entrar o pedir en una tienda queda inscrito en su
--    programa de lealtad (con regalo de bienvenida) y cada pedido entregado
--    cuenta como visita para la cortesía.
--
--  Es seguro correrlo más de una vez.
-- =====================================================================

-- ---------- 1) Historial de estados ----------
alter table public.pedidos add column if not exists historial jsonb not null default '[]'::jsonb;

-- Correo de quien hace el cambio (dueño o cajero); null si es el cliente o el sistema
create or replace function public.quien() returns text
language sql stable security definer set search_path = public as $$
  select (select u.email::text from auth.users u where u.id = auth.uid())
$$;

create or replace function public.pedido_historial() returns trigger
language plpgsql security definer set search_path = public as $$
declare por text := public.quien(); ev jsonb;
begin
  if tg_op = 'INSERT' then
    new.historial := jsonb_build_array(jsonb_build_object('e', new.estado, 't', coalesce(new.creado, now())));
    return new;
  end if;
  if new.estado is distinct from old.estado then
    ev := jsonb_build_object('e', new.estado, 't', now());
    if por is not null then ev := ev || jsonb_build_object('por', por); end if;
    new.historial := coalesce(old.historial, '[]'::jsonb) || jsonb_build_array(ev);
  end if;
  if new.pago_estado is distinct from old.pago_estado and new.pago_estado is not null then
    ev := jsonb_build_object('p', new.pago_estado, 't', now());
    if por is not null then ev := ev || jsonb_build_object('por', por); end if;
    new.historial := coalesce(new.historial, '[]'::jsonb) || jsonb_build_array(ev);
  end if;
  if jsonb_array_length(new.historial) > 60 then
    new.historial := (select jsonb_agg(x order by n) from (select x, n from jsonb_array_elements(new.historial) with ordinality a(x, n) order by n desc limit 60) s);
  end if;
  return new;
end $$;
drop trigger if exists pedido_historial on public.pedidos;
create trigger pedido_historial before insert or update on public.pedidos for each row execute function public.pedido_historial();

-- Pedidos que ya existían: su creación y su estado actual
update public.pedidos set historial =
  jsonb_build_array(jsonb_build_object('e', 'nuevo', 't', creado))
  || case when estado is not null and estado <> 'nuevo' then jsonb_build_array(jsonb_build_object('e', estado, 't', coalesce(actualizado, creado))) else '[]'::jsonb end
 where historial = '[]'::jsonb and codigo is not null;

-- ---------- 2) Cuentas de caja con permisos ----------
alter table public.miembros add column if not exists permisos text[] not null default array['pedidos','caja','clientes'];

create or replace function public.permisos_validos(p text[]) returns text[]
language sql immutable as $$
  select coalesce(array_agg(distinct x order by x), '{}') from unnest(coalesce(p, '{}')) x
   where x in ('pedidos','caja','clientes','opiniones','stats','precios','productos','promos')
$$;

-- ¿Puede hacer esto en la tienda? El dueño (y el súper admin) puede todo.
create or replace function public.puede(p_tienda uuid, p_permiso text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_super() or exists (select 1 from public.miembros m
    where m.tienda_id = p_tienda and m.user_id = auth.uid()
      and (m.rol = 'dueno' or (m.rol = 'caja' and p_permiso = any(m.permisos))))
$$;

-- Productos: crear y borrar requiere "productos"; editar requiere "productos" o "precios"
drop policy if exists "dueno crea platillos" on public.platillos;
create policy "dueno crea platillos" on public.platillos for insert with check (public.puede(tienda_id, 'productos'));
drop policy if exists "dueno borra platillos" on public.platillos;
create policy "dueno borra platillos" on public.platillos for delete using (public.puede(tienda_id, 'productos'));
drop policy if exists "dueno edita platillos" on public.platillos;
create policy "dueno edita platillos" on public.platillos for update
  using (public.puede(tienda_id, 'productos') or public.puede(tienda_id, 'precios') or public.puede(tienda_id, 'promos'))
  with check (public.puede(tienda_id, 'productos') or public.puede(tienda_id, 'precios') or public.puede(tienda_id, 'promos'));

-- Quien solo tiene "precios" o "promos" no puede cambiar lo demás del producto
create or replace function public.limitar_cambios_platillo() returns trigger
language plpgsql security definer set search_path = public as $$
declare pp boolean; pr boolean; po boolean;
begin
  if auth.uid() is null or public.puede(new.tienda_id, 'productos') then return new; end if;
  pr := public.puede(new.tienda_id, 'precios'); po := public.puede(new.tienda_id, 'promos');
  if not pr then new.precio := old.precio; new.disponible := old.disponible; end if;
  if not po then new.precio_oferta := old.precio_oferta; new.oferta_modo := old.oferta_modo; new.oferta_desde := old.oferta_desde;
                 new.oferta_hasta := old.oferta_hasta; new.oferta_dias := old.oferta_dias; end if;
  new.tienda_id := old.tienda_id; new.categoria_id := old.categoria_id; new.nombre := old.nombre; new.descripcion := old.descripcion;
  new.foto := old.foto; new.dibujo := old.dibujo; new.color := old.color; new.etiquetas := old.etiquetas; new.orden := old.orden;
  return new;
end $$;
drop trigger if exists limitar_cambios_platillo on public.platillos;
create trigger limitar_cambios_platillo before update on public.platillos for each row execute function public.limitar_cambios_platillo();

-- Categorías, grupos y opciones: "productos"
do $$ declare tb text; begin
  foreach tb in array array['categorias','grupos_opciones'] loop
    execute format('drop policy if exists "dueno crea %2$s" on public.%1$I', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
    execute format('create policy "dueno crea %2$s" on public.%1$I for insert with check (public.puede(tienda_id, ''productos''))', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
    execute format('drop policy if exists "dueno edita %2$s" on public.%1$I', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
    execute format('create policy "dueno edita %2$s" on public.%1$I for update using (public.puede(tienda_id, ''productos'')) with check (public.puede(tienda_id, ''productos''))', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
    execute format('drop policy if exists "dueno borra %2$s" on public.%1$I', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
    execute format('create policy "dueno borra %2$s" on public.%1$I for delete using (public.puede(tienda_id, ''productos''))', tb, case tb when 'categorias' then 'categorias' else 'grupos' end);
  end loop;
end $$;
drop policy if exists "dueno crea opciones" on public.opciones;
create policy "dueno crea opciones" on public.opciones for insert
  with check (exists (select 1 from public.grupos_opciones g where g.id = opciones.grupo_id and public.puede(g.tienda_id, 'productos')));
drop policy if exists "dueno edita opciones" on public.opciones;
create policy "dueno edita opciones" on public.opciones for update
  using (exists (select 1 from public.grupos_opciones g where g.id = opciones.grupo_id and public.puede(g.tienda_id, 'productos')))
  with check (exists (select 1 from public.grupos_opciones g where g.id = opciones.grupo_id and public.puede(g.tienda_id, 'productos')));
drop policy if exists "dueno borra opciones" on public.opciones;
create policy "dueno borra opciones" on public.opciones for delete
  using (exists (select 1 from public.grupos_opciones g where g.id = opciones.grupo_id and public.puede(g.tienda_id, 'productos')));
drop policy if exists "dueno crea platillo_grupos" on public.platillo_grupos;
create policy "dueno crea platillo_grupos" on public.platillo_grupos for insert
  with check (exists (select 1 from public.platillos p where p.id = platillo_grupos.platillo_id and public.puede(p.tienda_id, 'productos')));
drop policy if exists "dueno edita platillo_grupos" on public.platillo_grupos;
create policy "dueno edita platillo_grupos" on public.platillo_grupos for update
  using (exists (select 1 from public.platillos p where p.id = platillo_grupos.platillo_id and public.puede(p.tienda_id, 'productos')))
  with check (exists (select 1 from public.platillos p where p.id = platillo_grupos.platillo_id and public.puede(p.tienda_id, 'productos')));
drop policy if exists "dueno borra platillo_grupos" on public.platillo_grupos;
create policy "dueno borra platillo_grupos" on public.platillo_grupos for delete
  using (exists (select 1 from public.platillos p where p.id = platillo_grupos.platillo_id and public.puede(p.tienda_id, 'productos')));

-- Paquetes y 2x1: "promos"
drop policy if exists "dueno crea paquetes" on public.paquetes;
create policy "dueno crea paquetes" on public.paquetes for insert with check (public.puede(tienda_id, 'promos'));
drop policy if exists "dueno edita paquetes" on public.paquetes;
create policy "dueno edita paquetes" on public.paquetes for update using (public.puede(tienda_id, 'promos')) with check (public.puede(tienda_id, 'promos'));
drop policy if exists "dueno borra paquetes" on public.paquetes;
create policy "dueno borra paquetes" on public.paquetes for delete using (public.puede(tienda_id, 'promos'));
drop policy if exists "dueno crea paquete_items" on public.paquete_items;
create policy "dueno crea paquete_items" on public.paquete_items for insert
  with check (exists (select 1 from public.paquetes k where k.id = paquete_items.paquete_id and public.puede(k.tienda_id, 'promos')));
drop policy if exists "dueno edita paquete_items" on public.paquete_items;
create policy "dueno edita paquete_items" on public.paquete_items for update
  using (exists (select 1 from public.paquetes k where k.id = paquete_items.paquete_id and public.puede(k.tienda_id, 'promos')))
  with check (exists (select 1 from public.paquetes k where k.id = paquete_items.paquete_id and public.puede(k.tienda_id, 'promos')));
drop policy if exists "dueno borra paquete_items" on public.paquete_items;
create policy "dueno borra paquete_items" on public.paquete_items for delete
  using (exists (select 1 from public.paquetes k where k.id = paquete_items.paquete_id and public.puede(k.tienda_id, 'promos')));

-- Invitaciones pendientes (correo que todavía no entra)
create table if not exists public.invitaciones (
  tienda_id uuid not null references public.tiendas(id) on delete cascade,
  correo    text not null check (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(correo) <= 120),
  permisos  text[] not null default array['pedidos','caja','clientes'],
  creado    timestamptz not null default now(),
  primary key (tienda_id, correo)
);
alter table public.invitaciones enable row level security;
drop policy if exists "dueno ve invitaciones" on public.invitaciones;
create policy "dueno ve invitaciones" on public.invitaciones for select using (public.es_miembro(tienda_id, array['dueno']));

-- Mi equipo: cuentas ligadas a la tienda e invitaciones pendientes (solo el dueño)
create or replace function public.tienda_equipo(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return json_build_object(
    'miembros', coalesce((select json_agg(json_build_object('user_id', m.user_id, 'correo', u.email, 'rol', m.rol, 'permisos', m.permisos, 'yo', m.user_id = auth.uid())
                           order by m.rol desc, u.email) from public.miembros m left join auth.users u on u.id = m.user_id where m.tienda_id = p_tienda), '[]'::json),
    'invitaciones', coalesce((select json_agg(json_build_object('correo', i.correo, 'permisos', i.permisos, 'creado', i.creado) order by i.creado)
                           from public.invitaciones i where i.tienda_id = p_tienda), '[]'::json));
end $$;

-- Agregar cajero: si el correo ya tiene cuenta queda ligado; si no, queda invitado
create or replace function public.tienda_invitar(p_tienda uuid, p_correo text, p_permisos text[]) returns json
language plpgsql volatile security definer set search_path = public as $$
declare c text := lower(btrim(coalesce(p_correo, ''))); u uuid; pm text[] := public.permisos_validos(p_permisos);
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(c) > 120 then raise exception 'correo_invalido' using errcode = 'P0001'; end if;
  if (select count(*) from public.miembros where tienda_id = p_tienda) + (select count(*) from public.invitaciones where tienda_id = p_tienda) >= 20 then
    raise exception 'demasiados' using errcode = 'P0001'; end if;
  select id into u from auth.users where lower(email) = c;
  if u is not null then
    if exists (select 1 from public.miembros where tienda_id = p_tienda and user_id = u and rol = 'dueno') then raise exception 'ya_es_dueno' using errcode = 'P0001'; end if;
    insert into public.miembros (tienda_id, user_id, rol, permisos) values (p_tienda, u, 'caja', pm)
    on conflict (tienda_id, user_id) do update set permisos = excluded.permisos;
    delete from public.invitaciones where tienda_id = p_tienda and correo = c;
    return json_build_object('estado', 'agregado');
  end if;
  insert into public.invitaciones (tienda_id, correo, permisos) values (p_tienda, c, pm)
  on conflict (tienda_id, correo) do update set permisos = excluded.permisos;
  return json_build_object('estado', 'invitado');
end $$;

-- Cambiar permisos de un cajero (o de una invitación)
create or replace function public.tienda_permisos(p_tienda uuid, p_user uuid, p_correo text, p_permisos text[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_user is not null then
    update public.miembros set permisos = public.permisos_validos(p_permisos) where tienda_id = p_tienda and user_id = p_user and rol = 'caja';
  else
    update public.invitaciones set permisos = public.permisos_validos(p_permisos) where tienda_id = p_tienda and correo = lower(btrim(coalesce(p_correo, '')));
  end if;
end $$;

-- Quitar a un cajero (nunca al dueño)
create or replace function public.tienda_quitar(p_tienda uuid, p_user uuid, p_correo text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_user is not null then delete from public.miembros where tienda_id = p_tienda and user_id = p_user and rol = 'caja';
  else delete from public.invitaciones where tienda_id = p_tienda and correo = lower(btrim(coalesce(p_correo, ''))); end if;
end $$;

-- Al entrar: si alguien lo invitó con su correo, queda ligado a esa tienda
create or replace function public.reclamar_invitaciones() returns int
language plpgsql volatile security definer set search_path = public as $$
declare c text := lower(public.quien()); n int := 0; i public.invitaciones;
begin
  if auth.uid() is null or c is null then return 0; end if;
  for i in select * from public.invitaciones where correo = c loop
    insert into public.miembros (tienda_id, user_id, rol, permisos) values (i.tienda_id, auth.uid(), 'caja', i.permisos)
    on conflict (tienda_id, user_id) do nothing;
    delete from public.invitaciones where tienda_id = i.tienda_id and correo = c;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Mis permisos en cada tienda (para que el panel muestre solo lo permitido)
create or replace function public.mis_permisos(p_tienda uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('rol', m.rol, 'permisos', m.permisos) from public.miembros m where m.tienda_id = p_tienda and m.user_id = auth.uid()
$$;

-- ---------- 3) Clientes con cuenta: lealtad automática ----------
alter table public.clientes alter column cumple_dia drop not null;
alter table public.clientes alter column cumple_mes drop not null;
alter table public.clientes add column if not exists cuenta_id uuid references public.cuentas_clientes(id) on delete set null;
create index if not exists clientes_cuenta_idx on public.clientes (cuenta_id);

-- Inscribe (si hace falta) la cuenta en el programa de lealtad de la tienda. Devuelve el cliente.
create or replace function public.cliente_de_cuenta(p_tienda uuid, p_cuenta uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare t public.tiendas; a public.cuentas_clientes; cli public.clientes;
begin
  select * into t from public.tiendas where id = p_tienda;
  select * into a from public.cuentas_clientes where id = p_cuenta;
  if t.id is null or a.id is null or not public.tienda_fun(t, 'regalos') then return null; end if;
  select * into cli from public.clientes where tienda_id = t.id and (cuenta_id = a.id or celular = a.celular) order by coalesce(cuenta_id = a.id, false) desc limit 1;
  if cli.id is not null then
    if cli.cuenta_id is null then update public.clientes set cuenta_id = a.id where id = cli.id; end if;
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

-- Su tarjeta de lealtad en esta tienda (para mostrarla en "Mi cuenta")
create or replace function public.cuenta_lealtad(p_token text, p_slug text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); t public.tiendas; cid uuid;
begin
  if v is null then return null; end if;
  select * into t from public.tiendas where slug = p_slug and activa;
  if t.id is null then return null; end if;
  cid := public.cliente_de_cuenta(t.id, v);
  if cid is null then return null; end if;
  return (select json_build_object('tarjeta', c.codigo, 'visitas', (select count(*) from public.visitas x where x.cliente_id = c.id),
    'para_cortesia', t.visitas_para_cortesia, 'cortesia', t.cortesia,
    'cupones', coalesce((select json_agg(json_build_object('tipo', u.tipo, 'descripcion', u.descripcion, 'codigo', u.codigo, 'vence', u.vence) order by u.creado)
                from public.cupones u where u.cliente_id = c.id and u.canjeado_en is null and (u.vence is null or u.vence >= current_date)), '[]'::json))
    from public.clientes c where c.id = cid);
end $$;

-- Pedido de una cuenta: la inscribe; al entregarse cuenta como visita (y da la cortesía si toca)
create or replace function public.pedido_lealtad() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; t public.tiendas; n int;
begin
  if new.cuenta_id is null then return new; end if;
  if tg_op = 'INSERT' then perform public.cliente_de_cuenta(new.tienda_id, new.cuenta_id); return new; end if;
  if new.estado = 'entregado' and old.estado is distinct from 'entregado' then
    cid := public.cliente_de_cuenta(new.tienda_id, new.cuenta_id);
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

-- ---------- 4) "Mis pedidos" del cliente con cuenta ----------
create or replace function public.cuenta_pedidos(p_token text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token);
begin
  if v is null then return null; end if;
  return coalesce((select json_agg(x order by x.creado desc) from (
    select p.id, p.codigo, p.estado, p.modo, p.total, p.creado, p.piezas, t.nombre as tienda, t.slug
      from public.pedidos p join public.tiendas t on t.id = p.tienda_id
     where p.cuenta_id = v and p.codigo is not null
     order by p.creado desc limit 30) x), '[]'::json);
end $$;

-- ---------- 5) El detalle del pedido trae su historial ----------
create or replace function public.tienda_pedido(p_id bigint) returns json
language plpgsql volatile security definer set search_path = public as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where id = p_id;
  if p.id is null or not public.es_miembro(p.tienda_id) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.pedido_mensajes set leido = true where pedido_id = p.id and de = 'cliente' and not leido;
  return json_build_object('id', p.id, 'codigo', p.codigo, 'estado', p.estado, 'creado', p.creado, 'actualizado', p.actualizado,
    'modo', p.modo, 'total', p.total, 'envio', p.envio, 'piezas', p.piezas, 'mesa', p.mesa, 'items', coalesce(p.detalle, '[]'::jsonb),
    'nombre', p.cliente_nombre, 'tel', p.cliente_tel, 'direccion', p.direccion, 'colonia', p.colonia, 'referencia', p.referencia,
    'pago', p.pago, 'notas', p.notas, 'pago_metodo', p.pago_metodo, 'pago_estado', p.pago_estado, 'comprobante', p.comprobante, 'lat', p.lat, 'lng', p.lng,
    'historial', p.historial, 'con_cuenta', p.cuenta_id is not null,
    'encuesta', (select row_to_json(e) from public.encuestas e where e.pedido_id = p.id),
    'mensajes', coalesce((select json_agg(json_build_object('de', m.de, 'texto', m.texto, 'creado', m.creado, 'leido', m.leido) order by m.creado)
                          from public.pedido_mensajes m where m.pedido_id = p.id), '[]'::json));
end $$;

-- ---------- 6) Permisos ----------
revoke execute on function public.tienda_equipo(uuid) from public, anon;
grant execute on function public.tienda_equipo(uuid) to authenticated;
revoke execute on function public.tienda_invitar(uuid, text, text[]) from public, anon;
grant execute on function public.tienda_invitar(uuid, text, text[]) to authenticated;
revoke execute on function public.tienda_permisos(uuid, uuid, text, text[]) from public, anon;
grant execute on function public.tienda_permisos(uuid, uuid, text, text[]) to authenticated;
revoke execute on function public.tienda_quitar(uuid, uuid, text) from public, anon;
grant execute on function public.tienda_quitar(uuid, uuid, text) to authenticated;
revoke execute on function public.reclamar_invitaciones() from public, anon;
grant execute on function public.reclamar_invitaciones() to authenticated;
revoke execute on function public.mis_permisos(uuid) from public, anon;
grant execute on function public.mis_permisos(uuid) to authenticated;
revoke execute on function public.cliente_de_cuenta(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.quien() from public, anon;
grant execute on function public.cuenta_lealtad(text, text) to anon, authenticated;
grant execute on function public.cuenta_pedidos(text) to anon, authenticated;
