-- 36: Imprimir el ticket del pedido en la terminal Mercado Pago Point (Point Smart 1 y 2)
--  Necesita la 18 (equipo y permisos). Se puede correr más de una vez.
--  * tienda_point guarda el Access Token de Mercado Pago de cada tienda y la terminal elegida.
--    Nadie la puede leer desde el sitio: solo la función imprimir-point (con la llave de servicio).
--  * point_estado: dice si la tienda ya tiene terminal (para mostrar el botón "Imprimir en Point").
--    Al dueño también le dice los últimos 4 caracteres del token, para que sepa cuál guardó.
--  * point_guardar / point_quitar: solo el dueño.

create table if not exists public.tienda_point (
  tienda_id uuid primary key references public.tiendas(id) on delete cascade,
  access_token text not null,
  terminal_id text,
  actualizado timestamptz not null default now()
);
alter table public.tienda_point enable row level security;
-- Sin políticas: ni anon ni authenticated pueden leerla ni escribirla directo.
revoke all on public.tienda_point from anon, authenticated;

create or replace function public.point_estado(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare r public.tienda_point; dueno boolean := public.es_miembro(p_tienda, array['dueno']);
begin
  if not (dueno or public.puede(p_tienda, 'pedidos')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into r from public.tienda_point where tienda_id = p_tienda;
  if not found then return json_build_object('configurada', false); end if;
  return json_build_object('configurada', r.terminal_id is not null, 'terminal_id', r.terminal_id,
    'token_fin', case when dueno then right(r.access_token, 4) end, 'actualizado', r.actualizado);
end $$;

-- p_token null = deja el que ya estaba (para cambiar solo la terminal)
create or replace function public.point_guardar(p_tienda uuid, p_token text, p_terminal text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare tk text := nullif(btrim(coalesce(p_token, '')), ''); te text := nullif(btrim(coalesce(p_terminal, '')), '');
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if tk is not null and (char_length(tk) > 300 or tk !~ '^(APP_USR|TEST)-[A-Za-z0-9_-]+$') then raise exception 'token_invalido' using errcode = 'P0001'; end if;
  if te is not null and (char_length(te) > 120 or te !~ '^[A-Za-z0-9_-]+$') then raise exception 'terminal_invalida' using errcode = 'P0001'; end if;
  if tk is null and not exists (select 1 from public.tienda_point where tienda_id = p_tienda) then raise exception 'falta_token' using errcode = 'P0001'; end if;
  if tk is null then
    update public.tienda_point set terminal_id = te, actualizado = now() where tienda_id = p_tienda;
  else
    insert into public.tienda_point (tienda_id, access_token, terminal_id) values (p_tienda, tk, te)
    on conflict (tienda_id) do update set access_token = excluded.access_token, terminal_id = excluded.terminal_id, actualizado = now();
  end if;
  return public.point_estado(p_tienda);
end $$;

create or replace function public.point_quitar(p_tienda uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.es_miembro(p_tienda, array['dueno']) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from public.tienda_point where tienda_id = p_tienda;
end $$;

revoke execute on function public.point_estado(uuid) from public;
revoke execute on function public.point_guardar(uuid, text, text) from public;
revoke execute on function public.point_quitar(uuid) from public;
grant execute on function public.point_estado(uuid) to authenticated;
grant execute on function public.point_guardar(uuid, text, text) to authenticated;
grant execute on function public.point_quitar(uuid) to authenticated;
