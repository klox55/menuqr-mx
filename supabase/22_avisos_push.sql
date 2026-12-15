-- 22: Avisos de pedidos en el celular o la computadora aunque el panel esté cerrado (notificaciones push)
--  Necesita la migración 18 (permisos de caja). Se puede correr más de una vez.
--  * push_suscripciones: cada celular o computadora donde alguien del equipo activó los avisos
--  * push_config: llaves privadas de los avisos (las crea solita la función avisar-pedido). Nadie la puede leer desde el sitio.
--  * Cuando llega un pedido directo, un cliente escribe en el chat o manda su comprobante de pago,
--    la base le pide a la función avisar-pedido (Edge Function) que mande el aviso a esos dispositivos.
--  * Antes de correr esto hay que publicar la función avisar-pedido (ver pasos en el PR / CAMBIOS.md).

create extension if not exists pg_net;   -- para que la base pueda llamar a la función

-- ---------- 1) Configuración privada ----------
create table if not exists public.push_config (
  id            boolean primary key default true check (id),
  url           text,          -- dirección de la función avisar-pedido
  secreto       text not null default encode(extensions.gen_random_bytes(24), 'hex'),  -- clave entre la base y la función
  vapid         jsonb,         -- llaves de los avisos (las genera la función la primera vez)
  clave_publica text,
  actualizado   timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on table public.push_config from anon, authenticated;
insert into public.push_config (id, url)
values (true, 'https://rikegvkuwhxeomkusxgk.supabase.co/functions/v1/avisar-pedido')
on conflict (id) do nothing;

-- ---------- 2) Dispositivos con avisos ----------
create table if not exists public.push_suscripciones (
  id          bigint generated always as identity primary key,
  tienda_id   uuid not null references public.tiendas(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null check (char_length(endpoint) <= 1000),
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  dispositivo text check (char_length(dispositivo) <= 80),
  creado      timestamptz not null default now(),
  ultimo_ok   timestamptz,
  unique (endpoint, tienda_id)
);
create index if not exists push_suscripciones_tienda_idx on public.push_suscripciones (tienda_id);
alter table public.push_suscripciones enable row level security;
revoke all on table public.push_suscripciones from anon, authenticated;
grant select, delete on table public.push_suscripciones to authenticated;
drop policy if exists "veo mis dispositivos" on public.push_suscripciones;
create policy "veo mis dispositivos" on public.push_suscripciones for select using (user_id = auth.uid());
drop policy if exists "quito mis dispositivos" on public.push_suscripciones;
create policy "quito mis dispositivos" on public.push_suscripciones for delete using (user_id = auth.uid());

-- Guardar (o renovar) este dispositivo. Solo quien puede ver pedidos de la tienda.
create or replace function public.push_guardar(p_tienda uuid, p_endpoint text, p_p256dh text, p_auth text, p_dispositivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.puede(p_tienda, 'pedidos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_endpoint !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'datos_invalidos'; end if;
  if (select count(*) from public.push_suscripciones where user_id = auth.uid()) >= 30 then
    delete from public.push_suscripciones where id in (select id from public.push_suscripciones where user_id = auth.uid() order by coalesce(ultimo_ok, creado) limit 5);
  end if;
  insert into public.push_suscripciones (tienda_id, user_id, endpoint, p256dh, auth, dispositivo)
  values (p_tienda, auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_dispositivo, 80))
  on conflict (endpoint, tienda_id) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, dispositivo = excluded.dispositivo;
end $$;
revoke execute on function public.push_guardar(uuid, text, text, text, text) from public, anon;
grant execute on function public.push_guardar(uuid, text, text, text, text) to authenticated;

-- ---------- 3) Disparar el aviso ----------
create or replace function public.push_disparar(p_tipo text, p_tienda uuid, p_pedido bigint)
returns void language plpgsql security definer set search_path = public as $$
declare c public.push_config;
begin
  select * into c from public.push_config where id;
  if c.url is null or not exists (select 1 from public.push_suscripciones where tienda_id = p_tienda) then return; end if;
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('tipo', p_tipo, 'tienda_id', p_tienda, 'pedido_id', p_pedido),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aviso-secreto', c.secreto),
    timeout_milliseconds := 8000);
exception when others then
  raise warning 'push_disparar: %', sqlerrm;   -- un aviso fallido nunca detiene el pedido
end $$;
revoke execute on function public.push_disparar(text, uuid, bigint) from public, anon, authenticated;

create or replace function public.push_trg_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.codigo is not null then
    perform public.push_disparar('pedido', new.tienda_id, new.id);
  elsif tg_op = 'UPDATE' and new.pago_estado = 'en_revision' and old.pago_estado is distinct from 'en_revision' then
    perform public.push_disparar('pago', new.tienda_id, new.id);
  end if;
  return null;
end $$;
revoke execute on function public.push_trg_pedido() from public, anon, authenticated;

create or replace function public.push_trg_mensaje() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.de = 'cliente' then
    perform public.push_disparar('mensaje', (select tienda_id from public.pedidos where id = new.pedido_id), new.pedido_id);
  end if;
  return null;
end $$;
revoke execute on function public.push_trg_mensaje() from public, anon, authenticated;

drop trigger if exists push_pedido_nuevo on public.pedidos;
create trigger push_pedido_nuevo after insert on public.pedidos
  for each row execute function public.push_trg_pedido();
drop trigger if exists push_pedido_pago on public.pedidos;
create trigger push_pedido_pago after update of pago_estado on public.pedidos
  for each row execute function public.push_trg_pedido();
drop trigger if exists push_mensaje_cliente on public.pedido_mensajes;
create trigger push_mensaje_cliente after insert on public.pedido_mensajes
  for each row execute function public.push_trg_mensaje();
