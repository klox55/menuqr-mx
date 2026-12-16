-- 26: Estadísticas de la página "Únete" (la que invita a crear una tienda)
--  Necesita la migración 09 (crear_mi_tienda) y la 06 (es_super). Se puede correr más de una vez.
--  * visitas_unete: cada paso de una persona interesada en crear su tienda:
--      visita   = abrió la página Únete
--      registro = abrió la página para crear su tienda
--      cuenta   = creó su cuenta (correo y contraseña)
--      tienda   = terminó de crear su tienda
--    A cada teléfono o computadora se le da un número al azar ("visitante") para contar personas y no clics.
--    No se guarda la IP, el nombre ni el correo: solo de dónde llegó (?ref=..., o la página que la mandó) y si es celular o computadora.
--  * registrar_visita_unete(...): la llaman las páginas Únete y Registro. Cualquiera puede llamarla, por eso
--    revisa todo lo que recibe, no repite el mismo paso de la misma persona en 30 minutos y, para el paso
--    "tienda", solo lo acepta del dueño de esa tienda recién creada.
--  * super_visitas_unete(días): las estadísticas para el súper panel. Solo el súper administrador.
--  La tabla no se puede leer ni escribir directo (RLS sin permisos): solo con estas dos funciones.

create table if not exists public.visitas_unete (
  id          bigserial primary key,
  creado      timestamptz not null default now(),
  visitante   text not null check (visitante ~ '^[A-Za-z0-9-]{8,40}$'),
  paso        text not null check (paso in ('visita', 'registro', 'cuenta', 'tienda')),
  ref         text check (char_length(ref) <= 40),
  referente   text check (char_length(referente) <= 80),
  dispositivo text check (dispositivo in ('cel', 'compu')),
  tienda_id   uuid references public.tiendas(id) on delete set null
);
create index if not exists visitas_unete_creado on public.visitas_unete (creado);
create index if not exists visitas_unete_visitante on public.visitas_unete (visitante, paso, creado);
create unique index if not exists visitas_unete_tienda on public.visitas_unete (tienda_id) where tienda_id is not null;
alter table public.visitas_unete enable row level security;
revoke all on table public.visitas_unete from anon, authenticated;

create or replace function public.registrar_visita_unete(p_visitante text, p_paso text, p_ref text default null,
                                                         p_referente text default null, p_dispositivo text default null,
                                                         p_tienda uuid default null) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_ref text := nullif(left(trim(both '-' from regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9_.]+', '-', 'g')), 40), '');
  -- De la página que la mandó solo se guarda el dominio (facebook.com), nunca la dirección completa
  v_rte text := nullif(left(substring(lower(coalesce(p_referente, '')) from '^(?:[a-z]+://)?(?:www\.)?([a-z0-9.-]+)'), 80), '');
  v_tienda uuid := null;
begin
  if p_visitante is null or p_visitante !~ '^[A-Za-z0-9-]{8,40}$' then return false; end if;
  if p_paso is null or p_paso not in ('visita', 'registro', 'cuenta', 'tienda') then return false; end if;
  -- Freno por si alguien llena la tabla a propósito
  if (select count(*) from public.visitas_unete where creado > now() - interval '1 hour') > 5000 then return false; end if;
  if p_paso = 'tienda' then
    -- Solo el dueño, y solo una tienda creada en el último día
    select t.id into v_tienda from public.tiendas t join public.miembros m on m.tienda_id = t.id
     where t.id = p_tienda and m.user_id = auth.uid() and m.rol = 'dueno' and t.creado > now() - interval '1 day';
    if v_tienda is null or exists (select 1 from public.visitas_unete where tienda_id = v_tienda) then return false; end if;
  elsif exists (select 1 from public.visitas_unete
                 where visitante = p_visitante and paso = p_paso and creado > now() - interval '30 minutes') then
    return false;
  end if;
  insert into public.visitas_unete (visitante, paso, ref, referente, dispositivo, tienda_id)
  values (p_visitante, p_paso, v_ref, v_rte, case when p_dispositivo in ('cel', 'compu') then p_dispositivo end, v_tienda);
  return true;
end $$;
revoke execute on function public.registrar_visita_unete(text, text, text, text, text, uuid) from public;
grant execute on function public.registrar_visita_unete(text, text, text, text, text, uuid) to anon, authenticated;

create or replace function public.super_visitas_unete(p_dias int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  n int := greatest(1, least(coalesce(p_dias, 30), 3650));
  desde timestamptz := now() - make_interval(days => n);
begin
  if not coalesce(public.es_super(), false) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return (
    with v as (select * from public.visitas_unete where creado >= desde),
    -- De dónde llegó cada persona: el primer ?ref= que trajo, si no la página que la mandó, si no "directo"
    origen as (
      select distinct on (visitante) visitante,
             coalesce(ref, case when referente is not null then 'página: ' || referente end, 'directo') as origen
        from v order by visitante, (ref is null), (referente is null), creado
    ),
    personas as (
      select o.visitante, o.origen,
             bool_or(v.paso = 'visita') as vio, bool_or(v.paso = 'registro') as registro,
             bool_or(v.paso = 'cuenta') as cuenta, bool_or(v.paso = 'tienda') as tienda
        from origen o join v using (visitante) group by o.visitante, o.origen
    )
    select json_build_object(
      'dias', n,
      'visitas', (select count(*) from v where paso = 'visita'),
      'personas', (select count(*) from personas where vio),
      'registro', (select count(*) from personas where registro),
      'cuenta', (select count(*) from personas where cuenta),
      'tiendas', (select count(*) from v where paso = 'tienda'),
      'cel', (select count(distinct visitante) from v where paso = 'visita' and dispositivo = 'cel'),
      'compu', (select count(distinct visitante) from v where paso = 'visita' and dispositivo = 'compu'),
      'por_dia', coalesce((select json_agg(json_build_object('dia', d.dia::date, 'personas', coalesce(x.personas, 0), 'tiendas', coalesce(x.tiendas, 0)) order by d.dia)
          from generate_series((now() at time zone 'America/Mexico_City')::date - (n - 1), (now() at time zone 'America/Mexico_City')::date, '1 day') as d(dia)
          left join (select (creado at time zone 'America/Mexico_City')::date as dia,
                            count(distinct visitante) filter (where paso = 'visita') as personas,
                            count(*) filter (where paso = 'tienda') as tiendas
                       from v group by 1) x on x.dia = d.dia::date), '[]'),
      'origenes', coalesce((select json_agg(x order by x.personas desc, x.registro desc) from (
          select origen, count(*) filter (where vio) as personas, count(*) filter (where registro) as registro,
                 count(*) filter (where cuenta) as cuenta, count(*) filter (where tienda) as tiendas
            from personas group by origen) x), '[]'),
      'ultimas', coalesce((select json_agg(x order by x.creado desc) from (
          select v.creado, t.nombre, t.slug, o.origen
            from v join public.tiendas t on t.id = v.tienda_id left join origen o using (visitante)
           where v.paso = 'tienda' order by v.creado desc limit 20) x), '[]')
    )
  );
end $$;
revoke execute on function public.super_visitas_unete(int) from public, anon;
grant execute on function public.super_visitas_unete(int) to authenticated;
