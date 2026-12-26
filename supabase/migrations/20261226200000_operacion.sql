-- Operación comercial: ingreso, agenda, ventas, rentabilidad, reparaciones, canje e integraciones.

create function private.today() returns date language sql stable set search_path = '' as
  $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;
create function private.token() returns text language sql volatile set search_path = '' as
  $$ select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') $$;
create function private.reference(prefix text) returns text language sql volatile set search_path = '' as
  $$ select prefix || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 6)) $$;

-- ---------- Ingreso ----------
create table private.credentials (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,
  failures integer not null default 0,
  locked_until timestamptz
);
create table private.sessions (
  token_hash text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create function private.login_lookup(p_email text) returns table (user_id uuid, password_hash text, locked boolean)
language sql stable security definer set search_path = '' as $$
  select c.user_id, c.password_hash, coalesce(c.locked_until > now(), false)
  from private.credentials c join public.profiles p on p.id = c.user_id
  where c.email = lower(p_email) and p.active;
$$;
-- Cinco errores seguidos bloquean la cuenta 15 minutos.
create function private.login_failed(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update private.credentials set
    failures = case when failures >= 4 then 0 else failures + 1 end,
    locked_until = case when failures >= 4 then now() + interval '15 minutes' else locked_until end
  where user_id = p_user;
$$;
create function private.session_start(p_user uuid, p_token_hash text) returns void
language sql security definer set search_path = '' as $$
  update private.credentials set failures = 0, locked_until = null where user_id = p_user;
  delete from private.sessions where expires_at < now();
  insert into private.sessions (token_hash, user_id, expires_at) values (p_token_hash, p_user, now() + interval '12 hours');
$$;
create function private.session_user(p_token_hash text) returns table (id uuid, display_name text, role text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.role from private.sessions s join public.profiles p on p.id = s.user_id
  where s.token_hash = p_token_hash and s.expires_at > now() and p.active;
$$;
create function private.session_end(p_token_hash text) returns void
language sql security definer set search_path = '' as $$ delete from private.sessions where token_hash = p_token_hash $$;

create function public.create_user(p_name text, p_email text, p_role text, p_password_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  insert into public.profiles (display_name, role) values (p_name, p_role) returning id into v_id;
  insert into private.credentials (user_id, email, password_hash) values (v_id, lower(p_email), p_password_hash);
  return v_id;
end $$;
create function public.list_users() returns table (id uuid, display_name text, role text, active boolean, email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  return query select p.id, p.display_name, p.role, p.active, c.email
    from public.profiles p left join private.credentials c on c.user_id = p.id order by p.created_at;
end $$;
-- Dar de baja a alguien cierra sus sesiones. Siempre tiene que quedar un admin activo.
create function private.profile_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.active then delete from private.sessions where user_id = new.id; end if;
  if not exists (select 1 from public.profiles where role = 'admin' and active) then
    raise exception 'tiene que quedar un administrador activo' using errcode = 'P0001';
  end if;
  return null;
end $$;
create trigger guard after update on public.profiles for each row execute function private.profile_guard();

-- ---------- Configuración operativa ----------
alter table public.business_settings
  add column booking_enabled boolean not null default false,
  add column slot_minutes integer not null default 30 check (slot_minutes in (15, 20, 30, 45, 60, 90)),
  add column notice_hours integer not null default 3 check (notice_hours between 0 and 72),
  add column horizon_days integer not null default 14 check (horizon_days between 1 and 60),
  -- Apagado hasta que el responsable apruebe las tablas de canje.
  add column auto_quote boolean not null default false,
  -- Por debajo de este porcentaje se descuenta un cambio de batería (con flex, lo habitual en permutas).
  add column trade_battery_min integer check (trade_battery_min between 1 and 100);

create table public.availability (
  id bigint generated always as identity primary key,
  weekday integer not null check (weekday between 0 and 6), -- 0 = domingo
  starts time not null,
  ends time not null check (ends > starts),
  unique (weekday, starts)
);
create table public.blocked_days (day date primary key, note text check (length(note) <= 120));

-- ---------- Fotos ----------
create table public.product_photos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  alt text not null check (length(alt) between 1 and 160),
  position integer not null default 0,
  data bytea not null check (octet_length(data) between 1 and 900000)
);
create index on public.product_photos (product_id, position);
-- products.photos es la lista que lee la web: se mantiene sola a partir de las fotos cargadas.
create function private.sync_photos() returns trigger language plpgsql security definer set search_path = '' as $$
declare v uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products set photos = coalesce((
    select jsonb_agg(jsonb_build_object('src', '/fotos/' || f.id || '.webp', 'alt', f.alt) order by f.position, f.id)
    from public.product_photos f where f.product_id = v), '[]') where id = v;
  return null;
end $$;
create trigger sync after insert or update or delete on public.product_photos
  for each row execute function private.sync_photos();

-- ---------- Clientes ----------
create table public.interactions (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  kind text not null check (kind in ('nota', 'whatsapp', 'instagram', 'llamada', 'presencial')),
  body text not null check (length(body) between 1 and 1000),
  author uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.interactions (lead_id, created_at desc);
create function private.phone_key(p text) returns text language sql immutable set search_path = '' as
  $$ select nullif(right(regexp_replace(p, '\D', '', 'g'), 10), '') $$;
create index leads_phone on public.leads (private.phone_key(phone));
create index leads_instagram on public.leads (lower(instagram_username));

-- Una persona que vuelve a escribir suma historia a su ficha en vez de duplicarla.
create function private.upsert_lead(p_name text, p_phone text, p_instagram text, p_source text, p_campaign text, p_product uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.leads
  where (length(private.phone_key(p_phone)) = 10 and private.phone_key(phone) = private.phone_key(p_phone))
     or lower(instagram_username) = lower(p_instagram)
  order by last_interaction_at desc limit 1;
  if v_id is null then
    insert into public.leads (name, phone, instagram_username, source, campaign, product_id)
    values (p_name, p_phone, p_instagram, p_source, p_campaign, p_product) returning id into v_id;
  else
    update public.leads set last_interaction_at = now(),
      phone = coalesce(phone, p_phone), instagram_username = coalesce(instagram_username, p_instagram),
      product_id = coalesce(p_product, product_id),
      status = case when status = 'nuevo' then status else 'pendiente-respuesta' end
    where id = v_id;
  end if;
  return v_id;
end $$;

-- ---------- Límite de envíos ----------
-- Origen seudonimizado por el servidor. Se purga a las 24 horas.
create table private.request_origins (
  bucket text not null,
  client_hash text not null,
  created_at timestamptz not null default now()
);
create index on private.request_origins (client_hash, bucket, created_at);
create function private.throttle(p_bucket text, p_hash text, p_max integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(length(p_hash), 0) < 16 then raise exception 'origen inválido' using errcode = '22023'; end if;
  -- Serializa envíos del mismo origen: en paralelo no se puede superar el límite.
  perform pg_advisory_xact_lock(hashtextextended(p_bucket || p_hash, 0));
  delete from private.request_origins where created_at < now() - interval '24 hours';
  if (select count(*) from private.request_origins
      where client_hash = p_hash and bucket = p_bucket and created_at > now() - interval '1 hour') >= p_max then
    raise exception 'demasiadas solicitudes' using errcode = 'PT429';
  end if;
  insert into private.request_origins (bucket, client_hash) values (p_bucket, p_hash);
end $$;

-- ---------- Solicitudes ----------
alter table public.requests add column product_id uuid references public.products (id);

create function public.submit_request(
  p_kind text, p_reference text, p_name text, p_phone text, p_instagram text, p_answers jsonb,
  p_source text, p_campaign text, p_sku text, p_quote numeric, p_client_hash text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid; v_id uuid; v_product uuid;
begin
  perform private.throttle('solicitud', p_client_hash, 5);
  select id into v_product from public.products where sku = p_sku;
  v_lead := private.upsert_lead(p_name, p_phone, p_instagram, p_source, p_campaign, v_product);
  insert into public.requests (reference, kind, lead_id, answers, product_id, quote_status, quote_usd)
  values (p_reference, p_kind, v_lead, p_answers, v_product,
    case when p_quote is null then 'pendiente' else 'preliminar' end, p_quote) returning id into v_id;
  return v_id;
end $$;

-- ---------- Agenda ----------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  token text not null unique default private.token(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  reason text not null check (reason in ('compra', 'canje', 'servicio', 'retiro')),
  -- Equipo que quiere ver. No lo reserva: el inventario no cambia por un turno.
  product_id uuid references public.products (id),
  during tstzrange not null check (not isempty(during) and lower(during) is not null and upper(during) is not null),
  status text not null default 'pendiente' check (status in ('pendiente', 'confirmado', 'cancelado', 'realizado', 'ausente')),
  google_event_id text,
  created_at timestamptz not null default now(),
  -- Dos turnos vigentes no pueden superponerse, aunque se pidan en el mismo instante.
  constraint turno_superpuesto exclude using gist (during with &&) where (status in ('pendiente', 'confirmado'))
);
create index on public.appointments (lead_id);

create function public.free_slots() returns table (starts timestamptz)
language sql stable security definer set search_path = '' as $$
  select slot.s from public.business_settings b
  cross join lateral generate_series(private.today(), private.today() + b.horizon_days, interval '1 day') d
  join public.availability a on a.weekday = extract(dow from d)
  cross join lateral generate_series(
    (d::date + a.starts) at time zone 'America/Argentina/Buenos_Aires',
    (d::date + a.ends) at time zone 'America/Argentina/Buenos_Aires' - make_interval(mins => b.slot_minutes),
    make_interval(mins => b.slot_minutes)) slot (s)
  where b.booking_enabled
    and slot.s > now() + make_interval(hours => b.notice_hours)
    and not exists (select 1 from public.blocked_days x where x.day = d::date)
    and not exists (select 1 from public.appointments t where t.status in ('pendiente', 'confirmado')
      and t.during && tstzrange(slot.s, slot.s + make_interval(mins => b.slot_minutes)))
  order by slot.s;
$$;

create function public.book_appointment(
  p_name text, p_phone text, p_reason text, p_starts timestamptz, p_sku text, p_source text, p_campaign text, p_client_hash text
) returns text
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid; v_product uuid; v_token text; v_minutes integer;
begin
  perform private.throttle('turno', p_client_hash, 4);
  if not exists (select 1 from public.free_slots() f where f.starts = p_starts) then
    raise exception 'horario no disponible' using errcode = '23P01';
  end if;
  select slot_minutes into v_minutes from public.business_settings;
  select id into v_product from public.products where sku = p_sku;
  v_lead := private.upsert_lead(p_name, p_phone, null, p_source, p_campaign, v_product);
  insert into public.appointments (reference, lead_id, reason, product_id, during)
  values (private.reference('T'), v_lead, p_reason, v_product, tstzrange(p_starts, p_starts + make_interval(mins => v_minutes)))
  returning token into v_token;
  return v_token;
end $$;

-- La dirección viaja solo si el turno está confirmado.
create function public.appointment_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('reference', t.reference, 'reason', t.reason, 'status', t.status,
    'starts', lower(t.during), 'ends', upper(t.during), 'model_id', p.model_id, 'storage_gb', p.storage_gb, 'sku', p.sku,
    'address', case when t.status = 'confirmado' then b.address end,
    'locality', case when t.status = 'confirmado' then b.locality end,
    'maps_url', case when t.status = 'confirmado' then b.maps_url end)
  from public.appointments t cross join public.business_settings b left join public.products p on p.id = t.product_id
  where t.token = p_token;
$$;
create function public.cancel_appointment(p_token text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.appointments set status = 'cancelado'
  where token = p_token and status in ('pendiente', 'confirmado') and lower(during) > now();
  return found;
end $$;

-- ---------- Canje: tablas autorizadas ----------
create table public.trade_values (
  id bigint generated always as identity primary key,
  model_id text not null,
  storage_gb integer not null check (storage_gb > 0),
  value_usd numeric(10, 2) not null check (value_usd > 0),
  valid_until date not null,
  unique (model_id, storage_gb)
);
create table public.trade_deductions (
  id bigint generated always as identity primary key,
  concept text not null check (concept in ('detalles-leves', 'marcas-visibles', 'golpes-o-roturas',
    'bateria-con-flex', 'pantalla', 'biometria', 'camaras', 'carga')),
  model_id text, -- null: vale para todos los modelos sin importe propio
  amount_usd numeric(10, 2) not null check (amount_usd >= 0),
  valid_until date not null,
  unique nulls not distinct (concept, model_id)
);
create function public.quote_inputs(p_model text, p_storage integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when b.auto_quote then jsonb_build_object(
    'value', (select value_usd from public.trade_values where model_id = p_model and storage_gb = p_storage and valid_until >= private.today()),
    'batteryMin', b.trade_battery_min,
    'deductions', coalesce((select jsonb_object_agg(d.concept, d.amount_usd) from (
      select distinct on (concept) concept, amount_usd from public.trade_deductions
      where (model_id = p_model or model_id is null) and valid_until >= private.today()
      order by concept, model_id nulls last) d), '{}')) end
  from public.business_settings b;
$$;

-- ---------- Servicio técnico ----------
create table public.repair_prices (
  id bigint generated always as identity primary key,
  service text not null check (service in ('bateria', 'pantalla', 'carga', 'camara', 'audio', 'diagnostico', 'otra')),
  variant text check (variant in ('con-flex', 'sin-flex')),
  model_id text not null,
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  valid_until date not null,
  -- Batería con flex y sin flex son trabajos distintos: hay que decir cuál.
  check ((service = 'bateria') = (variant is not null)),
  unique nulls not distinct (service, variant, model_id)
);
create table public.repair_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default private.reference('R'),
  token text not null unique default private.token(),
  lead_id uuid not null references public.leads (id),
  request_id uuid references public.requests (id) on delete set null,
  model_id text not null,
  other_model text check (length(other_model) <= 60),
  service text not null check (service in ('bateria', 'pantalla', 'carga', 'camara', 'audio', 'diagnostico', 'otra')),
  variant text check (variant in ('con-flex', 'sin-flex')),
  fault text not null check (length(fault) between 1 and 600),
  status text not null default 'recibido' check (status in ('recibido', 'en-diagnostico', 'presupuesto-pendiente',
    'en-reparacion', 'control-de-calidad', 'listo-para-retirar', 'entregado', 'cancelado')),
  price_usd numeric(10, 2) check (price_usd >= 0),
  approved_on date,
  public_note text check (length(public_note) <= 400),
  internal_note text check (length(internal_note) <= 1000),
  delivered_on date,
  created_at timestamptz not null default now(),
  check (service = 'bateria' or variant is null),
  -- No se trabaja sin presupuesto aprobado ni se entrega sin importe (0 = sin cargo).
  check (status not in ('en-reparacion', 'control-de-calidad', 'listo-para-retirar', 'entregado')
    or (price_usd is not null and approved_on is not null)),
  check (status <> 'en-reparacion' or service <> 'bateria' or variant is not null),
  check ((status = 'entregado') = (delivered_on is not null))
);
create table public.repair_internal (
  order_id uuid primary key references public.repair_orders (id) on delete cascade,
  cost_usd numeric(10, 2) not null check (cost_usd >= 0)
);
create table public.repair_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.repair_orders (id) on delete cascade,
  status text not null,
  at timestamptz not null default now()
);
create function private.repair_track() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.repair_history (order_id, status) values (new.id, new.status);
  end if;
  return null;
end $$;
create trigger track after insert or update on public.repair_orders for each row execute function private.repair_track();
create function public.repair_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('reference', o.reference, 'model_id', o.model_id, 'other_model', o.other_model, 'service', o.service,
    'variant', o.variant, 'status', o.status, 'price_usd', o.price_usd, 'approved', o.approved_on is not null, 'note', o.public_note,
    'history', (select jsonb_agg(jsonb_build_object('status', h.status, 'at', h.at) order by h.id) from public.repair_history h where h.order_id = o.id))
  from public.repair_orders o
  -- El enlace deja de servir 90 días después de la entrega.
  where o.token = p_token and (o.delivered_on is null or o.delivered_on > private.today() - 90);
$$;

-- ---------- Costos, ventas y gastos ----------
create table public.unit_costs (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id),
  kind text not null check (kind in ('reparacion', 'acondicionamiento', 'gasto')),
  amount_usd numeric(10, 2) not null check (amount_usd > 0),
  spent_on date not null default private.today(),
  note text check (length(note) <= 200)
);
create index on public.unit_costs (product_id);
create table public.expenses (
  id bigint generated always as identity primary key,
  spent_on date not null default private.today(),
  category text not null check (length(category) between 1 and 60),
  amount_usd numeric(10, 2) not null check (amount_usd > 0),
  note text check (length(note) <= 200)
);
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default private.reference('V'),
  product_id uuid not null references public.products (id),
  lead_id uuid references public.leads (id) on delete set null,
  sold_on date not null default private.today(),
  price_usd numeric(10, 2) not null check (price_usd > 0),
  -- La permuta es una forma de pago: entra como unidad de stock, no como ingreso adicional.
  trade_in_product_id uuid unique references public.products (id),
  trade_in_usd numeric(10, 2) check (trade_in_usd > 0),
  payment text not null check (payment in ('usd', 'ars', 'mixto', 'otro')),
  evidence text not null check (length(trim(evidence)) between 3 and 300),
  sold_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text,
  check ((trade_in_product_id is null) = (trade_in_usd is null)),
  check (trade_in_product_id is distinct from product_id),
  check ((voided_at is null) = (void_reason is null))
);
-- Una unidad se vende una sola vez.
create unique index sales_unit on public.sales (product_id) where voided_at is null;
create index on public.sales (sold_on) where voided_at is null;
create table public.sale_internal (
  sale_id uuid primary key references public.sales (id) on delete cascade,
  fees_usd numeric(10, 2) not null default 0 check (fees_usd >= 0)
);

create function private.unit_cost(p uuid, as_of date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(i.cost_usd, 0) + coalesce((select sum(c.amount_usd) from public.unit_costs c where c.product_id = p and c.spent_on <= as_of), 0)
  from public.product_internal i where i.product_id = p;
$$;

-- Pedido de eliminación: borra los datos personales y deja la contabilidad, que no los necesita.
create function public.erase_lead(p_lead uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  delete from public.requests where lead_id = p_lead;
  delete from public.appointments where lead_id = p_lead;
  delete from public.interactions where lead_id = p_lead;
  delete from public.consents where lead_id = p_lead;
  update public.repair_orders set fault = 'Eliminado', public_note = null, internal_note = null where lead_id = p_lead;
  update public.leads set name = null, instagram_username = null, phone = null, notes = null, intent = null, outcome = null,
    product_interest = null, budget_usd = null, next_follow_up = null where id = p_lead;
end $$;

create sequence private.sku_seq;
create function public.next_sku() returns text language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin', 'vendedor') then raise exception 'sin permiso' using errcode = '42501'; end if;
  return 'LZ-' || lpad(nextval('private.sku_seq')::text, 4, '0');
end $$;

-- "Vendido" y "venta confirmada" solo existen si hay una venta registrada con su comprobante.
create function private.product_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare sold boolean := exists (select 1 from public.sales where product_id = new.id and voided_at is null);
begin
  if new.status = 'vendido' and not sold then
    raise exception 'para marcarlo vendido hay que registrar la venta' using errcode = 'P0001';
  elsif new.status <> 'vendido' and sold then
    raise exception 'el equipo tiene una venta registrada' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before insert or update of status on public.products for each row execute function private.product_guard();
create function private.lead_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'venta-confirmada' and (tg_op = 'INSERT' or old.status <> 'venta-confirmada')
     and not exists (select 1 from public.sales where lead_id = new.id and voided_at is null) then
    raise exception 'la venta se confirma registrándola con su comprobante' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before insert or update of status on public.leads for each row execute function private.lead_guard();

create function public.register_sale(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products; v_sale uuid; v_trade uuid; v_admin boolean := private.has_role('admin');
  v_price numeric := (p ->> 'price')::numeric; v_trade_usd numeric := (p ->> 'trade_usd')::numeric;
  v_lead uuid := (p ->> 'lead_id')::uuid; v_day date := coalesce((p ->> 'sold_on')::date, private.today()); v_sku text;
begin
  if not private.has_role('admin', 'vendedor') then raise exception 'sin permiso' using errcode = '42501'; end if;
  select * into v_product from public.products where id = (p ->> 'product_id')::uuid and deleted_at is null for update;
  if not found or v_product.status not in ('disponible', 'reservado', 'en-revision', 'proximo-ingreso') then
    raise exception 'el equipo no está disponible para vender' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.product_internal where product_id = v_product.id and cost_usd is not null) then
    raise exception 'falta que un administrador cargue el costo del equipo' using errcode = 'P0001';
  end if;
  if v_day > private.today() then raise exception 'la fecha de venta no puede ser futura' using errcode = 'P0001'; end if;
  if not v_admin then
    if v_price is distinct from v_product.price_usd then
      raise exception 'un precio distinto al publicado lo autoriza un administrador' using errcode = 'P0001';
    end if;
    if v_day <> private.today() then
      raise exception 'una venta con otra fecha la registra un administrador' using errcode = 'P0001';
    end if;
    if v_trade_usd is not null and not exists (select 1 from public.requests where lead_id = v_lead and kind = 'canje'
      and quote_status = 'definitiva' and quote_usd = v_trade_usd) then
      raise exception 'el canje necesita una cotización definitiva por ese importe' using errcode = 'P0001';
    end if;
  end if;
  if v_trade_usd is not null then
    v_sku := public.next_sku();
    insert into public.products (sku, slug, origin, model_id, storage_gb, color, condition, battery_pct, status)
    values (v_sku, (p ->> 'trade_model') || '-' || lower(v_sku), 'permuta', p ->> 'trade_model', (p ->> 'trade_storage')::integer,
      p ->> 'trade_color', 'usado', (p ->> 'trade_battery')::integer, 'en-revision') returning id into v_trade;
    insert into public.product_internal (product_id, cost_usd, acquired_on, imei) values (v_trade, v_trade_usd, v_day, p ->> 'trade_imei');
  end if;
  insert into public.sales (product_id, lead_id, sold_on, price_usd, trade_in_product_id, trade_in_usd, payment, evidence, sold_by)
  values (v_product.id, v_lead, v_day, v_price, v_trade, v_trade_usd, p ->> 'payment', p ->> 'evidence', private.uid()) returning id into v_sale;
  insert into public.sale_internal (sale_id, fees_usd) values (v_sale, case when v_admin then coalesce((p ->> 'fees')::numeric, 0) else 0 end);
  update public.products set status = 'vendido' where id = v_product.id;
  update public.leads set status = 'venta-confirmada', last_interaction_at = now(), next_follow_up = null where id = v_lead;
  return v_sale;
end $$;

create function public.void_sale(p_sale uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.sales;
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  select * into v from public.sales where id = p_sale and voided_at is null for update;
  if not found then raise exception 'la venta no existe o ya está anulada' using errcode = 'P0001'; end if;
  if exists (select 1 from public.sales where product_id = v.trade_in_product_id and voided_at is null) then
    raise exception 'el equipo recibido en canje ya se vendió: anulá primero esa venta' using errcode = 'P0001';
  end if;
  update public.sales set voided_at = now(), void_reason = p_reason where id = p_sale;
  update public.products set status = 'en-revision', published = false where id = v.product_id;
  update public.products set status = 'no-disponible', published = false, deleted_at = now() where id = v.trade_in_product_id;
  update public.leads set status = 'en-asesoramiento' where id = v.lead_id and status = 'venta-confirmada'
    and not exists (select 1 from public.sales where lead_id = v.lead_id and voided_at is null);
end $$;

-- ---------- Indicadores ----------
-- Valores base de un período; las comparaciones y porcentajes se calculan en src/domain/metrics.ts.
create function public.metrics(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  return (
    with s as (
      select x.*, private.unit_cost(x.product_id, 'infinity') as cost, coalesce(i.fees_usd, 0) as fees
      from public.sales x left join public.sale_internal i on i.sale_id = x.id
      where x.voided_at is null and x.sold_on between p_from and p_to
    ), r as (
      select o.price_usd, coalesce(i.cost_usd, 0) as cost from public.repair_orders o
      left join public.repair_internal i on i.order_id = o.id where o.delivered_on between p_from and p_to
    ), stock as (
      -- Solo lo que es de Luzu al cierre del período. Lo ofrecido por proveedores queda afuera.
      select private.unit_cost(p.id, p_to) as cost, p_to - i.acquired_on as days
      from public.products p join public.product_internal i on i.product_id = p.id
      where p.origin in ('propio', 'permuta') and i.acquired_on <= p_to
        and (p.deleted_at is null or (p.deleted_at at time zone 'America/Argentina/Buenos_Aires')::date > p_to)
        and not exists (select 1 from public.sales v where v.product_id = p.id and v.voided_at is null and v.sold_on <= p_to)
    ), l as (
      select exists (select 1 from public.sales v where v.lead_id = c.id and v.voided_at is null) as won from public.leads c
      where (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date between p_from and p_to
    )
    select jsonb_build_object(
      'salesRevenue', (select coalesce(sum(price_usd), 0) from s),
      'tradeInValue', (select coalesce(sum(trade_in_usd), 0) from s),
      'salesCost', (select coalesce(sum(cost), 0) from s),
      'salesFees', (select coalesce(sum(fees), 0) from s),
      'units', (select count(*) from s),
      'tradeIns', (select count(trade_in_product_id) from s),
      'repairs', (select count(*) from r),
      'repairRevenue', (select coalesce(sum(price_usd), 0) from r),
      'repairCost', (select coalesce(sum(cost), 0) from r),
      'expenses', (select coalesce(sum(amount_usd), 0) from public.expenses where spent_on between p_from and p_to),
      'leads', (select count(*) from l),
      'leadsWon', (select count(*) from l where won),
      'capital', (select coalesce(sum(cost), 0) from stock),
      'stockUnits', (select count(*) from stock),
      'stockDays', (select avg(days) from stock)));
end $$;
create function public.unit_costs_total() returns table (product_id uuid, total numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
  return query select i.product_id, private.unit_cost(i.product_id, 'infinity') from public.product_internal i;
end $$;

-- ---------- Medición propia ----------
-- Sin datos personales: qué se tocó y desde dónde.
create table public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  type text not null check (type in ('whatsapp_click', 'instagram_click', 'share', 'advisor_completed')),
  origin text check (length(origin) <= 40),
  sku text check (length(sku) <= 40),
  campaign text check (length(campaign) <= 80)
);
create index on public.events (type, at);
create function public.track(p_type text, p_origin text, p_sku text, p_campaign text, p_client_hash text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.throttle('evento', p_client_hash, 60);
  insert into public.events (type, origin, sku, campaign) values (p_type, p_origin, p_sku, p_campaign);
end $$;

-- ---------- Integraciones ----------
-- Bandeja de salida para n8n. Lleva identificadores y estados, nunca datos personales.
create table private.outbox (
  id bigint generated always as identity primary key,
  type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index on private.outbox (next_attempt_at) where delivered_at is null;
create function private.emit() returns trigger language plpgsql security definer set search_path = '' as $$
declare n jsonb := to_jsonb(new);
begin
  if tg_op = 'UPDATE' and n ->> 'status' is not distinct from to_jsonb(old) ->> 'status' then return null; end if;
  insert into private.outbox (type, payload) values (tg_argv[0] || case tg_op when 'INSERT' then '.creado' else '.estado' end,
    jsonb_strip_nulls(jsonb_build_object('id', n ->> 'id', 'reference', n ->> 'reference', 'status', n ->> 'status',
      'lead_id', n ->> 'lead_id', 'kind', n ->> 'kind',
      -- Un aviso al cliente exige su autorización vigente: la última respuesta manda.
      'notify', case when n ? 'lead_id' then coalesce((select c.kind <> 'baja' from public.consents c
        where c.lead_id = (n ->> 'lead_id')::uuid order by c.id desc limit 1), false) end)));
  return null;
end $$;
create trigger emit after insert or update on public.leads for each row execute function private.emit('cliente');
create trigger emit after insert on public.requests for each row execute function private.emit('solicitud');
create trigger emit after insert or update on public.appointments for each row execute function private.emit('turno');
create trigger emit after insert or update on public.repair_orders for each row execute function private.emit('reparacion');
create trigger emit after insert on public.sales for each row execute function private.emit('venta');

-- Entrega con reserva de 5 minutos: dos procesos a la vez no mandan lo mismo.
create function private.outbox_take(p_limit integer) returns table (id bigint, type text, payload jsonb, created_at timestamptz)
language sql security definer set search_path = '' as $$
  update private.outbox o set attempts = attempts + 1,
    next_attempt_at = now() + greatest(interval '5 minutes', interval '1 minute' * power(2, least(attempts, 10)))
  where o.id in (select x.id from private.outbox x where x.delivered_at is null and x.attempts < 12 and x.next_attempt_at <= now()
    order by x.id limit p_limit for update skip locked)
  returning o.id, o.type, o.payload, o.created_at;
$$;
create function private.outbox_done(p_id bigint) returns void language sql security definer set search_path = '' as
  $$ update private.outbox set delivered_at = now() where id = p_id $$;
-- WhatsApp avisó que alguien escribió: recién ahí hay conversación.
create function private.conversation_started(p_phone text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.leads set conversation_started_at = coalesce(conversation_started_at, now()), last_interaction_at = now()
  where length(private.phone_key(p_phone)) = 10 and private.phone_key(phone) = private.phone_key(p_phone);
  return found;
end $$;

-- ---------- Auditoría ----------
create trigger audit after insert or update or delete on public.sales for each row execute function private.audit('id', 'evidence');
create trigger audit after insert or update or delete on public.sale_internal for each row execute function private.audit('sale_id');
create trigger audit after insert or update or delete on public.unit_costs for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.expenses for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.trade_values for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.trade_deductions for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.repair_prices for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.repair_internal for each row execute function private.audit('order_id');
create trigger audit after insert or update or delete on public.availability for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.appointments for each row execute function private.audit('id', 'token');
create trigger audit after insert or update or delete on public.repair_orders for each row
  execute function private.audit('id', 'token', 'fault', 'public_note', 'internal_note', 'other_model');

-- ---------- Permisos ----------
do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'private') loop
    execute format('alter table %I.%I enable row level security', t.schemaname, t.tablename);
  end loop;
end $$;
revoke all on all functions in schema public, private from public;

grant execute on function public.submit_request, public.free_slots, public.book_appointment, public.appointment_by_token,
  public.cancel_appointment, public.repair_by_token, public.quote_inputs, public.track to luzu_publico;
grant execute on function private.login_lookup, private.login_failed, private.session_start, private.session_user, private.session_end,
  private.outbox_take, private.outbox_done, private.conversation_started, private.throttle to luzu_acceso;
grant execute on function public.create_user, public.list_users, public.erase_lead, public.next_sku, public.register_sale, public.void_sale,
  public.metrics, public.unit_costs_total, public.free_slots, private.today, private.phone_key, private.token, private.reference to luzu_equipo;

create policy "foto publicada" on public.product_photos for select to luzu_publico
  using (exists (select 1 from public.products p where p.id = product_id));
grant select on public.product_photos to luzu_publico;

-- Lo que todo el equipo ve y trabaja.
do $$
declare t text;
begin
  foreach t in array array['availability', 'blocked_days', 'product_photos', 'interactions', 'appointments', 'repair_prices',
    'repair_orders', 'repair_history', 'sales', 'events'] loop
    execute format('grant select on public.%I to luzu_equipo', t);
    execute format('create policy "lee el equipo" on public.%I for select to luzu_equipo using ((select private.has_role(''admin'', ''vendedor'')))', t);
  end loop;
  foreach t in array array['interactions', 'appointments', 'repair_orders'] loop
    execute format('create policy "carga el equipo" on public.%I for insert to luzu_equipo with check ((select private.has_role(''admin'', ''vendedor'')))', t);
  end loop;
  foreach t in array array['appointments', 'repair_orders'] loop
    execute format('create policy "edita el equipo" on public.%I for update to luzu_equipo using ((select private.has_role(''admin'', ''vendedor''))) with check ((select private.has_role(''admin'', ''vendedor'')))', t);
  end loop;
  -- Dinero, tablas de precios y configuración: solo administradores.
  foreach t in array array['availability', 'blocked_days', 'product_photos', 'repair_prices', 'trade_values', 'trade_deductions',
    'unit_costs', 'expenses', 'repair_internal', 'sale_internal'] loop
    execute format('grant select, insert, update, delete on public.%I to luzu_equipo', t);
    execute format('create policy "administra admin" on public.%I for all to luzu_equipo using ((select private.has_role(''admin''))) with check ((select private.has_role(''admin'')))', t);
  end loop;
end $$;
grant insert on public.interactions, public.appointments, public.repair_orders to luzu_equipo;
grant update (status, during, google_event_id) on public.appointments to luzu_equipo;
grant update (service, variant, fault, status, price_usd, approved_on, public_note, internal_note, delivered_on) on public.repair_orders to luzu_equipo;

-- Supabase expone el esquema public por su API: a sus roles se les cierra todo.
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;
