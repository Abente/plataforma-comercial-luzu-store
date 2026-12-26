-- Base operativa de Luzu Store.
-- Criterio: todo cerrado por defecto; cada permiso se otorga de forma explícita.

-- Funciona en cualquier Postgres 15 o posterior, Supabase incluido. Solo el servidor web se conecta;
-- en cada operación baja sus permisos a uno de estos roles:
--   luzu_publico: visitas.  luzu_equipo: personas con sesión.  luzu_acceso: ingreso e integraciones.
do $$
declare r text;
begin
  foreach r in array array['luzu_publico', 'luzu_equipo', 'luzu_acceso'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin', r);
    end if;
    execute format('grant %I to current_user', r);
  end loop;
end $$;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to luzu_equipo, luzu_publico, luzu_acceso;

-- Quién opera. Lo fija el servidor por transacción, después de validar la sesión.
create function private.uid() returns uuid language sql stable set search_path = '' as
  $$ select nullif(current_setting('luzu.user_id', true), '')::uuid $$;

-- ---------- Usuarios internos ----------
-- Tener cuenta no da acceso: hace falta un perfil activo, que solo crea un admin.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(display_name) between 1 and 80),
  role text not null check (role in ('admin', 'vendedor')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create function private.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = private.uid() and p.active and p.role = any (roles)
  );
$$;

-- ---------- Contenido y configuración ----------
create table public.business_settings (
  only_row boolean primary key default true check (only_row),
  name text not null,
  instagram text not null check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  whatsapp text check (whatsapp ~ '^549[0-9]{10}$'),
  address text,
  area text,
  locality text,
  maps_url text check (maps_url ~ '^https://'),
  hours jsonb,
  stock_max_age_hours integer not null default 72 check (stock_max_age_hours between 1 and 720)
);
insert into public.business_settings (name, instagram, area)
values ('Luzu Store', 'luzu_store', 'Zona Oeste, Buenos Aires');

create table public.faqs (
  id text primary key,
  topic text not null,
  question text not null,
  answer text not null,
  position integer not null default 0,
  published boolean not null default true
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  quote text not null,
  source_url text not null check (source_url ~ '^https://'),
  consent boolean not null default false,
  published boolean not null default false,
  -- Sin autorización del cliente no se puede publicar.
  check (consent or not published)
);

-- ---------- Inventario ----------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (length(sku) between 1 and 40),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Propio: comprado por Luzu. Permuta: recibido en canje. Proveedor: ofrecido por un tercero, no es capital.
  origin text not null default 'propio' check (origin in ('propio', 'permuta', 'proveedor')),
  model_id text not null,
  storage_gb integer not null check (storage_gb > 0),
  color text not null check (length(color) > 0),
  condition text not null check (condition in ('nuevo', 'usado')),
  battery_pct integer check (battery_pct between 1 and 100),
  cosmetic text,
  repair_history text,
  price_usd numeric(10, 2) check (price_usd > 0),
  warranty text,
  description text,
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'),
  status text not null default 'en-revision'
    check (status in ('disponible', 'reservado', 'vendido', 'en-revision', 'proximo-ingreso', 'no-disponible')),
  published boolean not null default false,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Se puede cargar incompleto (una permuta recién recibida), pero no publicar.
  check (not published or (price_usd is not null and (condition <> 'usado' or battery_pct is not null)))
);

-- Tabla aparte: ninguna consulta a products puede arrastrar estos datos por error.
create table public.product_internal (
  product_id uuid primary key references public.products (id) on delete cascade,
  -- Precio de compra o valor de toma. Los demás gastos de la unidad van en unit_costs.
  cost_usd numeric(10, 2) check (cost_usd >= 0),
  acquired_on date,
  supplier text,
  imei text,
  notes text
);

create function private.stock_is_fresh(confirmed timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select confirmed > now() - make_interval(hours => s.stock_max_age_hours)
  from public.business_settings s;
$$;

-- ---------- Clientes y solicitudes ----------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text check (length(name) <= 60),
  instagram_username text check (instagram_username ~ '^[A-Za-z0-9._]{1,30}$'),
  phone text check (length(phone) <= 25),
  source text not null check (length(source) <= 60),
  campaign text check (length(campaign) <= 80),
  product_id uuid references public.products (id),
  product_interest text,
  budget_usd numeric(10, 2) check (budget_usd > 0),
  intent text,
  status text not null default 'nuevo' check (status in (
    'nuevo', 'pendiente-respuesta', 'en-asesoramiento', 'cotizado', 'interesado', 'visita-coordinada',
    'seguimiento-pendiente', 'venta-confirmada', 'venta-perdida', 'sin-resultado', 'postventa')),
  priority text not null default 'media' check (priority in ('alta', 'media', 'baja')),
  next_follow_up date,
  outcome text,
  notes text,
  -- Un clic no es una conversación: esto se completa cuando el cliente escribió de verdad.
  conversation_started_at timestamptz,
  created_at timestamptz not null default now(),
  last_interaction_at timestamptz not null default now()
);

create table public.consents (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  kind text not null check (kind in ('recordatorio', 'seguimiento', 'baja')),
  evidence text not null,
  created_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^[CS]-[A-Z0-9]{6}$'),
  kind text not null check (kind in ('canje', 'servicio')),
  lead_id uuid not null references public.leads (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and length(answers::text) <= 6000),
  quote_status text not null default 'pendiente' check (quote_status in ('pendiente', 'preliminar', 'definitiva')),
  quote_usd numeric(10, 2) check (quote_usd > 0),
  inspected_by uuid references public.profiles (id),
  inspected_at timestamptz,
  created_at timestamptz not null default now(),
  -- Un importe solo existe si la cotización dejó de estar pendiente, y al revés.
  check ((quote_status = 'pendiente') = (quote_usd is null)),
  -- La definitiva exige constancia de quién revisó el equipo y cuándo.
  check (quote_status <> 'definitiva' or (inspected_by is not null and inspected_at is not null))
);

create index on public.products (status) where published and deleted_at is null;
create index on public.leads (status, last_interaction_at desc);
create index on public.requests (created_at desc);
create index on public.requests (lead_id);
create index on public.consents (lead_id);

-- ---------- Auditoría ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  table_name text not null,
  row_id text not null,
  before jsonb,
  after jsonb
);

-- Guarda solo lo que cambió. Los argumentos del trigger son columnas con datos
-- personales: se omiten para que borrar a un cliente no deje copias acá.
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  k text := coalesce(n, o) ->> tg_argv[0];
  hidden text[] := tg_argv[1:];
  ob jsonb;
  nb jsonb;
begin
  o := o - hidden;
  n := n - hidden;
  if tg_op = 'UPDATE' then
    if o = n then return null; end if;
    select jsonb_object_agg(e.key, e.value) into ob from jsonb_each(o) e where n -> e.key is distinct from e.value;
    select jsonb_object_agg(e.key, e.value) into nb from jsonb_each(n) e where o -> e.key is distinct from e.value;
  else
    ob := o;
    nb := n;
  end if;
  insert into public.audit_log (actor, action, table_name, row_id, before, after)
  values (private.uid(), lower(tg_op), tg_table_name, k, ob, nb);
  return null;
end;
$$;

create trigger audit after insert or update or delete on public.products
  for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.product_internal
  for each row execute function private.audit('product_id');
create trigger audit after insert or update or delete on public.profiles
  for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.business_settings
  for each row execute function private.audit('only_row');
create trigger audit after insert or update or delete on public.faqs
  for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.testimonials
  for each row execute function private.audit('id', 'author', 'quote', 'source_url');
create trigger audit after insert or update or delete on public.leads
  for each row execute function private.audit('id', 'name', 'instagram_username', 'phone', 'notes', 'intent', 'outcome', 'product_interest');
create trigger audit after insert or update or delete on public.requests
  for each row execute function private.audit('id', 'answers');

-- ---------- Operaciones ----------
-- El vendedor cambia estado y confirma stock, pero no precio ni publicación.
create function public.set_product_status(product uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin', 'vendedor') then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  update public.products set status = new_status, confirmed_at = now()
  where id = product and deleted_at is null;
  if not found then
    raise exception 'producto inexistente' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------- Permisos ----------
revoke all on all tables in schema public from public;
revoke all on all functions in schema public from public;
revoke all on all functions in schema private from public;
alter default privileges revoke all on functions from public;

alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.faqs enable row level security;
alter table public.testimonials enable row level security;
alter table public.products enable row level security;
alter table public.product_internal enable row level security;
alter table public.leads enable row level security;
alter table public.consents enable row level security;
alter table public.requests enable row level security;
alter table public.audit_log enable row level security;

grant execute on function private.has_role(text[]), private.uid() to luzu_equipo;
grant execute on function private.stock_is_fresh(timestamptz) to luzu_publico, luzu_equipo;
grant execute on function public.set_product_status(uuid, text) to luzu_equipo;

grant select on public.faqs, public.testimonials to luzu_publico, luzu_equipo;
grant select on public.business_settings to luzu_equipo;
-- La dirección exacta no se publica: la recibe quien tiene un turno confirmado.
grant select (only_row, name, instagram, whatsapp, area, locality, hours, stock_max_age_hours) on public.business_settings to luzu_publico;
grant select on public.products to luzu_equipo;
-- La web pública no ve ni el origen de la unidad.
grant select (id, sku, slug, model_id, storage_gb, color, condition, battery_pct, cosmetic, repair_history,
  price_usd, warranty, description, photos, status, published, featured, created_at, confirmed_at)
  on public.products to luzu_publico;
grant insert, update on public.products, public.product_internal, public.profiles to luzu_equipo;
grant insert, update, delete on public.faqs, public.testimonials to luzu_equipo;
grant update on public.business_settings to luzu_equipo;
grant select on public.profiles, public.product_internal, public.audit_log, public.leads, public.requests, public.consents to luzu_equipo;
grant insert, update, delete on public.leads to luzu_equipo;
grant update (quote_status, quote_usd, inspected_by, inspected_at) on public.requests to luzu_equipo;
grant insert (lead_id, kind, evidence) on public.consents to luzu_equipo;

create policy "lectura pública" on public.business_settings for select to luzu_publico, luzu_equipo using (true);
create policy "edita admin" on public.business_settings for update to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "lectura pública" on public.faqs for select to luzu_publico, luzu_equipo using (published);
create policy "administra admin" on public.faqs for all to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "lectura pública" on public.testimonials for select to luzu_publico, luzu_equipo using (published);
create policy "administra admin" on public.testimonials for all to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "catálogo público" on public.products for select to luzu_publico
  using (published and status = 'disponible' and deleted_at is null and private.stock_is_fresh(confirmed_at));
create policy "lee el equipo" on public.products for select to luzu_equipo
  using ((select private.has_role('admin', 'vendedor')));
create policy "crea admin" on public.products for insert to luzu_equipo
  with check ((select private.has_role('admin')));
create policy "edita admin" on public.products for update to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "solo admin" on public.product_internal for all to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "perfil propio" on public.profiles for select to luzu_equipo using (id = (select private.uid()));
create policy "administra admin" on public.profiles for all to luzu_equipo
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "lee admin" on public.audit_log for select to luzu_equipo using ((select private.has_role('admin')));

create policy "lee el equipo" on public.leads for select to luzu_equipo using ((select private.has_role('admin', 'vendedor')));
create policy "crea el equipo" on public.leads for insert to luzu_equipo with check ((select private.has_role('admin', 'vendedor')));
create policy "edita el equipo" on public.leads for update to luzu_equipo
  using ((select private.has_role('admin', 'vendedor'))) with check ((select private.has_role('admin', 'vendedor')));
create policy "borra admin" on public.leads for delete to luzu_equipo using ((select private.has_role('admin')));

create policy "lee el equipo" on public.requests for select to luzu_equipo using ((select private.has_role('admin', 'vendedor')));
create policy "cotiza el equipo" on public.requests for update to luzu_equipo
  using ((select private.has_role('admin', 'vendedor'))) with check ((select private.has_role('admin', 'vendedor')));

create policy "lee el equipo" on public.consents for select to luzu_equipo using ((select private.has_role('admin', 'vendedor')));
create policy "registra el equipo" on public.consents for insert to luzu_equipo with check ((select private.has_role('admin', 'vendedor')));
