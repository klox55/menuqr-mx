-- 42: Que regresen (2.2.0): resumen semanal con un consejo y clientes que regresan
--  Se puede correr más de una vez. No cambia nada de las tiendas ni del menú: solo agrega dos consultas para el panel.
--  * tienda_resumen_semanal: la última semana completa (lunes a domingo, en la hora de la tienda) comparada con la anterior.
--  * tienda_regresan: quién ya compró 2 veces o más en 6 meses, y si aceptó recibir promociones.
--  * clientes.escrito_en y escrito_tipo: cuándo se le escribió por última vez, para no escribirle de más.
alter table public.clientes add column if not exists escrito_en timestamptz, add column if not exists escrito_tipo text;

create or replace function public.tienda_resumen_semanal(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare t public.tiendas; tz text; lun date; ini timestamptz; fin timestamptz; ant timestamptz;
begin
  if not public.es_miembro(p_tienda) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into t from public.tiendas where id = p_tienda;
  if t.id is null then return null; end if;
  tz := coalesce(nullif(t.zona_horaria, ''), 'America/Mexico_City');
  lun := date_trunc('week', now() at time zone tz)::date - 7;
  ini := lun::timestamp at time zone tz; fin := (lun + 7)::timestamp at time zone tz; ant := (lun - 7)::timestamp at time zone tz;
  return (
    with v as (select sesion, tipo, ref, creado >= ini as esta from public.eventos where tienda_id = t.id and creado >= ant and creado < fin and tipo in ('visita', 'foto', 'agregar')),
         p as (select estado, total, creado >= ini as esta from public.pedidos where tienda_id = t.id and not coalesce(prueba, false) and creado >= ant and creado < fin),
         visto as (select v.ref, count(distinct v.sesion)::int n from v where esta and tipo in ('foto', 'agregar') and ref is not null group by v.ref)
    select json_build_object('desde', lun, 'hasta', lun + 6,
      'completa', t.creado < ini,
      'visitas', (select count(*) from v where esta and tipo = 'visita'), 'visitas_antes', (select count(*) from v where not esta and tipo = 'visita'),
      'pedidos', (select count(*) from p where esta), 'pedidos_antes', (select count(*) from p where not esta),
      'cancelados', (select count(*) from p where esta and estado = 'cancelado'),
      'ventas', (select coalesce(sum(total), 0) from p where esta and estado <> 'cancelado'),
      'visto', (select json_build_object('id', x.id, 'nombre', x.nombre->>'es', 'personas', visto.n, 'oferta', x.precio_oferta is not null)
                  from visto join public.platillos x on x.id = visto.ref and x.tienda_id = t.id and x.disponible order by visto.n desc, x.orden limit 1)));
end $$;

create or replace function public.tienda_regresan(p_tienda uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'clientes') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return (
    with p as (select right(regexp_replace(coalesce(c.celular, o.cliente_tel, ''), '\D', '', 'g'), 10) as cel, coalesce(c.nombre, o.cliente_nombre) as nombre, o.total, o.creado, o.detalle
                 from public.pedidos o left join public.cuentas_clientes c on c.id = o.cuenta_id
                where o.tienda_id = p_tienda and not coalesce(o.prueba, false) and o.estado <> 'cancelado' and o.creado > now() - interval '180 days'),
         g as (select cel, (array_agg(nombre order by creado desc) filter (where btrim(coalesce(nombre, '')) <> ''))[1] as nombre, count(*)::int as pedidos, sum(total) as total, max(creado) as ultimo
                 from p where length(cel) = 10 group by cel having count(*) >= 2)
    select coalesce(json_agg(x order by x.acepta desc, x.pedidos desc, x.ultimo desc), '[]'::json) from (
      select g.cel as celular, coalesce(k.nombre, g.nombre, 'Cliente') as nombre, g.pedidos, g.total, g.ultimo, coalesce(k.acepta_promos, false) as acepta, k.escrito_en, k.escrito_tipo,
        (select i->>'nombre' from p, jsonb_array_elements(coalesce(p.detalle, '[]'::jsonb)) i where p.cel = g.cel and coalesce(i->>'nombre', '') <> ''
          group by 1 order by count(*) desc, max(p.creado) desc limit 1) as favorito
        from g left join lateral (select * from public.clientes c where c.tienda_id = p_tienda and right(c.celular, 10) = g.cel order by c.acepta_promos desc, c.creado limit 1) k on true
       order by coalesce(k.acepta_promos, false) desc, g.pedidos desc, g.ultimo desc limit 100) x);
end $$;

-- Anota que ya se le escribió. Solo a quien aceptó recibir promociones.
create or replace function public.tienda_cliente_escrito(p_tienda uuid, p_celular text, p_tipo text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.puede(p_tienda, 'clientes') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.clientes set escrito_en = now(), escrito_tipo = case when p_tipo = 'cupon' then 'cupon' else 'gracias' end
   where tienda_id = p_tienda and right(celular, 10) = right(regexp_replace(coalesce(p_celular, ''), '\D', '', 'g'), 10) and length(regexp_replace(coalesce(p_celular, ''), '\D', '', 'g')) >= 10 and acepta_promos;
  return found;
end $$;

revoke execute on function public.tienda_resumen_semanal(uuid), public.tienda_regresan(uuid), public.tienda_cliente_escrito(uuid, text, text) from public, anon;
grant execute on function public.tienda_resumen_semanal(uuid), public.tienda_regresan(uuid), public.tienda_cliente_escrito(uuid, text, text) to authenticated;
notify pgrst, 'reload schema';
