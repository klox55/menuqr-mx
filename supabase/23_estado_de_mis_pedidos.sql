-- 23: Estado de "Mis pedidos" en el teléfono del cliente
--  Necesita la migración 16. Se puede correr más de una vez. No cambia ninguna tabla.
--  * pedidos_estado(códigos): con los códigos de seguimiento que el teléfono ya tiene guardados,
--    regresa el estado de cada pedido (Recibido, En camino, Entregado…) para la lista "Mis pedidos".
--    Solo lee: no marca mensajes como leídos ni trae datos personales (nombre, teléfono, dirección).
--    El código de seguimiento es secreto (20 letras al azar), igual que el link que ya tiene el cliente.
--  * cuenta_vincular(token, códigos): al entrar o crear la cuenta, los pedidos hechos desde este teléfono
--    sin cuenta (o que quedaron sueltos al crear un PIN nuevo) pasan a la cuenta. Solo toma pedidos sin dueño
--    y solo con su código secreto, así nadie se puede llevar pedidos ajenos.

create or replace function public.pedidos_estado(p_codigos text[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.creado desc), '[]'::json) from (
    select p.id, p.codigo, p.estado, p.modo, p.total, p.creado, t.nombre as tienda, t.slug
      from public.pedidos p join public.tiendas t on t.id = p.tienda_id
     where p.codigo = any (
       select c from unnest(coalesce(p_codigos, '{}'::text[])[1:20]) c where c ~ '^[A-Za-z0-9]{16,32}$')
  ) x;
$$;

create or replace function public.cuenta_vincular(p_token text, p_codigos text[]) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); n integer;
begin
  if v is null then return 0; end if;
  update public.pedidos set cuenta_id = v
   where cuenta_id is null and codigo = any (
     select c from unnest(coalesce(p_codigos, '{}'::text[])[1:20]) c where c ~ '^[A-Za-z0-9]{16,32}$');
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.pedidos_estado(text[]) from public;
grant execute on function public.pedidos_estado(text[]) to anon, authenticated;
revoke execute on function public.cuenta_vincular(text, text[]) from public;
grant execute on function public.cuenta_vincular(text, text[]) to anon, authenticated;
