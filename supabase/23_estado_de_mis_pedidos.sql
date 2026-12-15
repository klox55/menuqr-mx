-- 23: Estado de "Mis pedidos" en el teléfono del cliente
--  Necesita la migración 16. Se puede correr más de una vez. No cambia ninguna tabla.
--  * pedidos_estado(códigos): con los códigos de seguimiento que el teléfono ya tiene guardados,
--    regresa el estado de cada pedido (Recibido, En camino, Entregado…) para la lista "Mis pedidos".
--    Solo lee: no marca mensajes como leídos ni trae datos personales (nombre, teléfono, dirección).
--    El código de seguimiento es secreto (20 letras al azar), igual que el link que ya tiene el cliente.
--  * cuenta_vincular(token, códigos): al entrar o crear la cuenta, los pedidos hechos desde este teléfono
--    sin cuenta (o que quedaron sueltos al crear un PIN nuevo) pasan a la cuenta. Solo toma pedidos sin dueño
--    y solo con su código secreto, así nadie se puede llevar pedidos ajenos.
--  * cuenta_reiniciar (crear un PIN nuevo): los pedidos que siguen abiertos (no entregados ni cancelados,
--    de las últimas 24 horas) se quedan con la cuenta nueva. Antes se soltaban y el cliente perdía su pedido en vivo.
--    Los pedidos viejos o terminados siguen soltándose por seguridad (cualquiera que sepa el celular puede crear un PIN nuevo).

create or replace function public.pedidos_estado(p_codigos text[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.creado desc), '[]'::json) from (
    select p.id, p.codigo, p.estado, p.modo, p.total, p.creado, t.nombre as tienda, t.slug
      from public.pedidos p join public.tiendas t on t.id = p.tienda_id
     where p.codigo = any (
       select c from unnest((coalesce(p_codigos, '{}'::text[]))[1:20]) c where c ~ '^[A-Za-z0-9]{16,32}$')
  ) x;
$$;

create or replace function public.cuenta_vincular(p_token text, p_codigos text[]) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare v uuid := public.cuenta_de_token(p_token); n integer;
begin
  if v is null then return 0; end if;
  update public.pedidos set cuenta_id = v
   where cuenta_id is null and codigo = any (
     select c from unnest((coalesce(p_codigos, '{}'::text[]))[1:20]) c where c ~ '^[A-Za-z0-9]{16,32}$');
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.cuenta_reiniciar(p_celular text, p_pin text, p_nombre text, p_datos jsonb default null,
                                                   p_acepta_aviso boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
declare cel text := public.cel_mx(p_celular); abiertos bigint[]; res json; nueva uuid;
begin
  if cel is null then raise exception 'celular_invalido' using errcode = 'P0001'; end if;
  if exists (select 1 from public.cuentas_clientes where celular = cel and bloqueada_hasta > now()) then
    raise exception 'bloqueada' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(p.id), '{}') into abiertos
    from public.pedidos p join public.cuentas_clientes c on c.id = p.cuenta_id
   where c.celular = cel and p.estado not in ('entregado', 'cancelado') and p.creado > now() - interval '24 hours';
  delete from public.cuentas_clientes where celular = cel;
  res := public.cuenta_crear(cel, p_pin, p_nombre, p_datos, p_acepta_aviso);
  select id into nueva from public.cuentas_clientes where celular = cel;
  if nueva is not null and cardinality(abiertos) > 0 then
    update public.pedidos set cuenta_id = nueva where id = any (abiertos) and cuenta_id is null;
    res := json_build_object('token', res->>'token', 'cuenta', public.cuenta_ficha(nueva));   -- con el conteo de pedidos al día
  end if;
  return res;
end $$;

revoke execute on function public.pedidos_estado(text[]) from public;
grant execute on function public.pedidos_estado(text[]) to anon, authenticated;
revoke execute on function public.cuenta_vincular(text, text[]) from public;
grant execute on function public.cuenta_vincular(text, text[]) to anon, authenticated;
