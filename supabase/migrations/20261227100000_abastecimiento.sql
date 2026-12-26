-- Inventario híbrido: unidades propias, ofertas de proveedores y encargos.
--
-- products          publicación. Con origen propio, permuta o encargo es además una unidad física de Luzu.
--                   Con origen proveedor es solo la cara pública de una oferta: no hay unidad ni capital.
-- supplier_offers   lo que ofrece un proveedor. Privado.
-- orders            pedido de un cliente sobre una oferta. Al recibirlo nace la unidad física (origen encargo).

-- ---------- Publicaciones ----------
alter table public.products drop constraint products_origin_check;
alter table public.products
  add constraint products_origin_check check (origin in ('propio', 'permuta', 'encargo', 'proveedor')),
  -- Calculada: nadie puede publicar algo de proveedor como entrega inmediata.
  add column delivery text not null generated always as (case origin when 'proveedor' then 'por-encargo' else 'inmediata' end) stored,
  -- Lo que se trajo para un cliente no se le ofrece a otro.
  add constraint encargo_no_publicado check (origin <> 'encargo' or not published);
grant select (delivery) on public.products to luzu_publico;

-- ---------- Configuración interna ----------
create table public.supply_settings (
  only_row boolean primary key default true check (only_row),
  -- Marcas que usa el dueño para elegir. Las del proveedor se declaran en su perfil.
  owner_markers text[] not null default '{⭐,🌟,favorito,destacado}',
  extra_cost_usd numeric(10, 2) not null default 0 check (extra_cost_usd >= 0),
  round_to integer not null default 1 check (round_to in (1, 5, 10, 50)),
  -- Sin valor no hay alerta: el mínimo lo define el dueño.
  min_margin_pct numeric(5, 2) check (min_margin_pct between 0 and 99),
  -- Importancia de cada factor de la puntuación, de 0 a 5. Arranca pareja a propósito.
  weights jsonb not null default '{"precio":1,"ganancia":1,"bateria":1,"demanda":1,"rotacion":1,"proveedor":1,"criterio":3}' check (jsonb_typeof(weights) = 'object')
);
insert into public.supply_settings default values;
alter table public.business_settings
  -- Hasta qué hora una seña cuenta como "de la mañana", y qué días se entrega. Sin datos no se estima.
  add column order_cutoff time,
  add column order_weekdays integer[] not null default '{}' check (order_weekdays <@ '{0,1,2,3,4,5,6}');

create table public.price_rules (
  id bigint generated always as identity primary key,
  -- fija: suma USD. recargo: % sobre el costo. margen: % sobre el precio final.
  kind text not null check (kind in ('fija', 'recargo', 'margen')),
  value numeric(10, 2) not null check (value > 0),
  condition text check (condition in ('nuevo', 'usado')),
  model_id text,
  supplier_id uuid,
  cost_from numeric(10, 2) check (cost_from >= 0),
  cost_to numeric(10, 2),
  check (kind <> 'margen' or value < 100),
  check (cost_to is null or cost_to > coalesce(cost_from, 0))
);

-- ---------- Proveedores y ofertas ----------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  -- Perfil de interpretación de sus listas.
  default_currency text check (default_currency in ('USD', 'ARS')),
  default_condition text check (default_condition in ('nuevo', 'usado')),
  aliases jsonb not null default '{}' check (jsonb_typeof(aliases) = 'object'),
  markers text[] not null default '{}',
  -- De 1 a 5, según la experiencia del dueño. Vacío: sin datos.
  reliability integer check (reliability between 1 and 5),
  notes text check (length(notes) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.price_rules add foreign key (supplier_id) references public.suppliers (id) on delete cascade;

create table public.supplier_imports (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id),
  version integer not null,
  source text not null check (source in ('texto', 'txt', 'csv', 'xlsx')),
  filename text check (length(filename) <= 160),
  scope text not null check (scope in ('completa', 'parcial')),
  mode text not null check (mode in ('todo', 'marcados', 'oportunidades', 'actualizar')),
  star_source text not null check (star_source in ('propias', 'proveedor', 'ninguna')),
  -- El original se guarda siempre: sirve para auditar y para volver a interpretar.
  raw_text text not null check (length(raw_text) between 1 and 400000),
  raw_file bytea check (octet_length(raw_file) <= 4000000),
  raw_hash text generated always as (md5(raw_text)) stored,
  ars_rate numeric(12, 2) check (ars_rate > 0),
  listed_on date not null,
  valid_until timestamptz not null,
  skipped_lines text[] not null default '{}',
  status text not null default 'borrador' check (status in ('borrador', 'aplicada', 'deshecha', 'descartada')),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  unique (supplier_id, version)
);
-- La misma lista del mismo día no se carga dos veces. Otro día es una reconfirmación.
create unique index supplier_imports_repeat on public.supplier_imports (supplier_id, raw_hash, listed_on) where status in ('borrador', 'aplicada');

create table public.supplier_offers (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id),
  -- Código que usa el proveedor para esa unidad, si lo informa.
  supplier_ref text check (length(supplier_ref) <= 60),
  model_id text not null,
  storage_gb integer not null check (storage_gb > 0),
  color text,
  condition text not null check (condition in ('nuevo', 'usado')),
  battery_pct integer check (battery_pct between 1 and 100),
  cosmetic text,
  repairs text,
  notes text,
  cost_usd numeric(10, 2) not null check (cost_usd > 0),
  favorite boolean not null default false,
  status text not null default 'vigente' check (status in ('vigente', 'sin-confirmar', 'no-disponible')),
  valid_until timestamptz not null,
  confirmed_at timestamptz not null default now(),
  last_import_id uuid references public.supplier_imports (id),
  product_id uuid unique references public.products (id),
  created_at timestamptz not null default now()
);
create index on public.supplier_offers (supplier_id, model_id, storage_gb);
create table public.offer_costs (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.supplier_offers (id) on delete cascade,
  import_id uuid references public.supplier_imports (id),
  cost_usd numeric(10, 2) not null,
  at timestamptz not null default now()
);
create index on public.offer_costs (offer_id);

create table public.import_items (
  id bigint generated always as identity primary key,
  import_id uuid not null references public.supplier_imports (id) on delete cascade,
  position integer not null,
  raw text not null,
  supplier_ref text,
  model_id text,
  storage_gb integer,
  color text,
  condition text check (condition in ('nuevo', 'usado')),
  battery_pct integer check (battery_pct between 1 and 100),
  cosmetic text,
  repairs text,
  notes text,
  cost numeric(12, 2) check (cost > 0),
  currency text check (currency in ('USD', 'ARS')),
  cost_usd numeric(10, 2) check (cost_usd > 0),
  listed boolean not null default true,
  -- Confianza de 0 a 100 por campo, y lo que una persona tiene que mirar.
  confidence jsonb not null default '{}',
  issues text[] not null default '{}',
  reviewed boolean not null default false,
  supplier_star boolean not null default false,
  favorite boolean not null default false,
  selection text not null default 'pendiente' check (selection in ('pendiente', 'seleccionado', 'descartado')),
  discard_reason text check (length(discard_reason) <= 120),
  -- Precio elegido a mano. Vacío: el que da la regla.
  price_usd numeric(10, 2) check (price_usd > 0),
  match_kind text not null default 'nueva' check (match_kind in ('nueva', 'misma', 'dudosa', 'repetida')),
  match_offer_id uuid references public.supplier_offers (id),
  match_reviewed boolean not null default false,
  unique (import_id, position)
);
create table private.import_changes (
  id bigint generated always as identity primary key,
  import_id uuid not null references public.supplier_imports (id),
  offer_id uuid not null references public.supplier_offers (id),
  offer_before jsonb,   -- null: la creó esta importación
  product_before jsonb
);

-- Qué eligió el dueño, para aprender después. Separado de lo que rindió: eso sale de consultas y ventas.
create table public.supply_decisions (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  offer_id uuid references public.supplier_offers (id),
  import_id uuid references public.supplier_imports (id),
  decision text not null check (decision in ('seleccionado', 'no-elegido', 'descartado', 'favorito', 'quita-favorito', 'publicado', 'retirado', 'precio')),
  reason text check (length(reason) <= 120),
  score integer check (score between 0 and 100),
  detail jsonb not null default '{}'
);

-- Lo que el dueño explica: por qué algo es buena o mala oferta para él. Con condiciones, suma al puntaje;
-- sin condiciones queda como explicación, para el futuro asistente.
create table public.buying_criteria (
  id bigint generated always as identity primary key,
  explanation text not null check (length(trim(explanation)) between 5 and 600),
  verdict text not null check (verdict in ('muy-buena', 'buena', 'floja', 'no-me-sirve')),
  model_id text, condition text check (condition in ('nuevo', 'usado')), color text check (length(color) <= 40),
  min_storage integer check (min_storage > 0), min_battery integer check (min_battery between 1 and 100), max_battery integer check (max_battery between 1 and 100),
  max_cost numeric(10, 2) check (max_cost > 0), min_margin_pct numeric(5, 2) check (min_margin_pct between 0 and 99),
  repairs text check (repairs in ('con', 'sin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create function private.offer_live(p_product uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.supplier_offers o where o.product_id = p_product and o.status = 'vigente' and o.valid_until > now());
$$;
drop policy "catálogo público" on public.products;
create policy "catálogo público" on public.products for select to luzu_publico using (
  published and status = 'disponible' and deleted_at is null
  -- Lo propio vence por falta de confirmación; lo de proveedores, cuando vence o desaparece su lista.
  and case origin when 'proveedor' then private.offer_live(id) else private.stock_is_fresh(confirmed_at) end);

-- Una oferta no se convierte en unidad cambiándole el origen: se compra (acquire_offer) o se encarga (orders).
create function private.origin_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Un encargo que se cayó deja la unidad en Luzu: ahí sí pasa a stock propio.
  if old.origin = 'encargo' and new.origin = 'propio' and not exists (select 1 from public.orders where unit_id = new.id
    and status not in ('cancelado', 'devolucion-pendiente', 'devolucion-realizada')) then return new; end if;
  if old.origin <> new.origin and (old.origin = 'proveedor' or new.origin in ('proveedor', 'encargo')) then
    raise exception 'el origen de este equipo no se cambia a mano' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger origin_guard before update of origin on public.products for each row execute function private.origin_guard();
create function private.sale_origin_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select origin from public.products where id = new.product_id) = 'proveedor' then
    raise exception 'es una oferta de proveedor: primero registrá el encargo o la compra' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger origin_guard before insert on public.sales for each row execute function private.sale_origin_guard();

-- ---------- Importación ----------
create function private.only_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'sin permiso' using errcode = '42501'; end if;
end $$;

-- Compara cada fila con las ofertas conocidas de ese proveedor. No toca lo que una persona ya resolvió.
create function public.match_import(p_import uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.supplier_imports; i record; v_offer uuid; v_kind text;
begin
  perform private.only_admin();
  select * into v from public.supplier_imports where id = p_import and status = 'borrador' for update;
  if not found then return; end if;
  update public.import_items set match_kind = 'nueva', match_offer_id = null where import_id = p_import and not match_reviewed;
  for i in select * from public.import_items where import_id = p_import and not match_reviewed order by position loop
    v_offer := null;
    v_kind := 'nueva';
    if exists (select 1 from public.import_items x where x.import_id = p_import and x.position < i.position
        and case when i.supplier_ref is not null and x.supplier_ref is not null then x.supplier_ref = i.supplier_ref
          else x.supplier_ref is not distinct from i.supplier_ref and x.model_id = i.model_id and x.storage_gb = i.storage_gb and x.condition = i.condition
          and lower(x.color) is not distinct from lower(i.color) and x.battery_pct is not distinct from i.battery_pct
          and (i.condition = 'nuevo' or (x.cost_usd is not distinct from i.cost_usd and x.cosmetic is not distinct from i.cosmetic)) end) then
      v_kind := 'repetida';
    elsif i.supplier_ref is not null and exists (select 1 from public.supplier_offers o where o.supplier_id = v.supplier_id and o.supplier_ref = i.supplier_ref) then
      select o.id into v_offer from public.supplier_offers o where o.supplier_id = v.supplier_id and o.supplier_ref = i.supplier_ref order by o.created_at desc limit 1;
      v_kind := 'misma';
    else
      select o.id into v_offer from public.supplier_offers o
      where o.supplier_id = v.supplier_id and o.status <> 'no-disponible' and o.model_id = i.model_id and o.storage_gb = i.storage_gb
        and o.condition = i.condition and lower(o.color) is not distinct from lower(i.color) and o.battery_pct is not distinct from i.battery_pct
        and (o.supplier_ref is null or i.supplier_ref is null)
        and not exists (select 1 from public.import_items x where x.import_id = p_import and x.match_offer_id = o.id)
      order by (o.cost_usd = i.cost_usd) desc, o.confirmed_at desc limit 1;
      -- Un nuevo es intercambiable. Dos usados parecidos pueden ser dos teléfonos: lo decide una persona.
      if v_offer is not null then v_kind := case i.condition when 'nuevo' then 'misma' else 'dudosa' end; end if;
    end if;
    update public.import_items set match_kind = v_kind, match_offer_id = v_offer where id = i.id;
  end loop;
end $$;

create function private.publish_offer(p_offer uuid, p_price numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.supplier_offers; v_sku text; v_product uuid; v_changed boolean;
begin
  select * into o from public.supplier_offers where id = p_offer for update;
  if o.status <> 'vigente' or o.valid_until <= now() then raise exception 'la oferta no está vigente: confirmala antes de publicar' using errcode = 'P0001'; end if;
  if p_price is null then raise exception 'falta el precio de venta' using errcode = 'P0001'; end if;
  if o.color is null then raise exception 'falta el color' using errcode = 'P0001'; end if;
  if o.condition = 'usado' and o.battery_pct is null then raise exception 'para publicar un usado falta la batería' using errcode = 'P0001'; end if;
  if o.product_id is null then
    v_sku := public.next_sku();
    insert into public.products (sku, slug, origin, model_id, storage_gb, color, condition, battery_pct, cosmetic, repair_history, price_usd, status, published)
    values (v_sku, o.model_id || '-' || case when o.storage_gb >= 1024 then (o.storage_gb / 1024) || 'tb' else o.storage_gb || 'gb' end || '-' || lower(v_sku),
      'proveedor', o.model_id, o.storage_gb, o.color, o.condition, o.battery_pct, o.cosmetic, o.repairs, p_price, 'disponible', true)
    returning id into v_product;
    update public.supplier_offers set product_id = v_product where id = p_offer;
    insert into public.supply_decisions (actor, offer_id, decision, detail) values (private.uid(), p_offer, 'publicado', jsonb_build_object('price', p_price));
  else
    select price_usd is distinct from p_price into v_changed from public.products where id = o.product_id;
    update public.products set color = o.color, battery_pct = o.battery_pct, cosmetic = o.cosmetic, repair_history = o.repairs, price_usd = p_price,
      status = 'disponible', published = true, confirmed_at = now() where id = o.product_id;
    if v_changed then insert into public.supply_decisions (actor, offer_id, decision, detail) values (private.uid(), p_offer, 'precio', jsonb_build_object('price', p_price)); end if;
  end if;
end $$;

-- Aprueba una lista entera o nada. Lo seleccionado se publica; el resto queda como información interna.
create function public.apply_import(p_import uuid, p_scores jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.supplier_imports; i record; v_offer uuid; v_before jsonb; v_product jsonb; n_new int := 0; n_same int := 0; n_pub int := 0; n_gone int := 0; n int;
begin
  perform private.only_admin();
  select * into v from public.supplier_imports where id = p_import for update;
  if not found or v.status <> 'borrador' then raise exception 'esta lista ya se procesó' using errcode = 'P0001'; end if;
  if v.valid_until <= now() then raise exception 'la lista está vencida: actualizá la vigencia' using errcode = 'P0001'; end if;
  select count(*) into n from public.import_items where import_id = p_import and match_kind = 'dudosa' and selection <> 'descartado';
  if n > 0 then raise exception 'hay % usados que pueden ser los mismos de antes: indicá si lo son', n using errcode = 'P0001'; end if;
  select count(*) into n from public.import_items where import_id = p_import and selection = 'seleccionado'
    and ((cardinality(issues) > 0 and not reviewed) or not listed or match_kind = 'repetida' or cost_usd is null or price_usd is null);
  if n > 0 then raise exception 'hay % seleccionados sin revisar, sin precio, repetidos o no disponibles', n using errcode = 'P0001'; end if;

  for i in select * from public.import_items where import_id = p_import order by position loop
    v_offer := i.match_offer_id;
    if i.match_kind = 'repetida' then continue; end if;
    if i.selection <> 'seleccionado' then
      insert into public.supply_decisions (actor, offer_id, import_id, decision, reason, score, detail)
      values (private.uid(), v_offer, p_import, case i.selection when 'descartado' then 'descartado' else 'no-elegido' end, i.discard_reason, (p_scores ->> i.id::text)::int,
        jsonb_build_object('model', i.model_id, 'storage', i.storage_gb, 'condition', i.condition, 'cost', i.cost_usd));
    end if;
    -- Sin los datos mínimos, o con dudas sin revisar, no se crea ni se confirma ninguna oferta.
    if v_offer is null and (i.selection = 'descartado' or not i.listed or v.mode = 'actualizar') then continue; end if;
    if i.model_id is null or i.storage_gb is null or i.condition is null or i.cost_usd is null or (cardinality(i.issues) > 0 and not i.reviewed) then continue; end if;

    if v_offer is null then
      insert into public.supplier_offers (supplier_id, supplier_ref, model_id, storage_gb, color, condition, battery_pct, cosmetic, repairs, notes, cost_usd, favorite, valid_until, last_import_id)
      values (v.supplier_id, i.supplier_ref, i.model_id, i.storage_gb, i.color, i.condition, i.battery_pct, i.cosmetic, i.repairs, i.notes, i.cost_usd, i.favorite, v.valid_until, p_import)
      returning id into v_offer;
      insert into private.import_changes (import_id, offer_id) values (p_import, v_offer);
      n_new := n_new + 1;
    else
      select to_jsonb(o) into v_before from public.supplier_offers o where o.id = v_offer;
      select jsonb_build_object('price_usd', p.price_usd, 'published', p.published, 'color', p.color, 'battery_pct', p.battery_pct, 'cosmetic', p.cosmetic, 'repair_history', p.repair_history)
        into v_product from public.products p where p.id = (v_before ->> 'product_id')::uuid;
      insert into private.import_changes (import_id, offer_id, offer_before, product_before) values (p_import, v_offer, v_before, v_product);
      update public.supplier_offers set color = coalesce(i.color, color), battery_pct = coalesce(i.battery_pct, battery_pct), cosmetic = coalesce(i.cosmetic, cosmetic),
        repairs = coalesce(i.repairs, repairs), notes = coalesce(i.notes, notes), supplier_ref = coalesce(i.supplier_ref, supplier_ref), cost_usd = i.cost_usd,
        favorite = favorite or i.favorite, status = case when i.listed then 'vigente' else 'no-disponible' end, valid_until = v.valid_until, confirmed_at = now(), last_import_id = p_import
      where id = v_offer;
      n_same := n_same + 1;
    end if;
    update public.import_items set match_offer_id = v_offer where id = i.id;
    insert into public.offer_costs (offer_id, import_id, cost_usd) values (v_offer, p_import, i.cost_usd);

    if i.selection = 'seleccionado' then
      insert into public.supply_decisions (actor, offer_id, import_id, decision, score, detail) values (private.uid(), v_offer, p_import, 'seleccionado',
        (p_scores ->> i.id::text)::int, jsonb_build_object('model', i.model_id, 'storage', i.storage_gb, 'condition', i.condition, 'cost', i.cost_usd, 'price', i.price_usd));
      perform private.publish_offer(v_offer, i.price_usd);
      n_pub := n_pub + 1;
    else
      update public.products set published = false where id = (select product_id from public.supplier_offers where id = v_offer) and published;
    end if;
  end loop;

  -- Lista completa: lo que dejó de aparecer sale de la web hasta que alguien lo confirme. Una parcial no toca el resto.
  if v.scope = 'completa' then
    insert into private.import_changes (import_id, offer_id, offer_before)
      select p_import, o.id, to_jsonb(o) from public.supplier_offers o where o.supplier_id = v.supplier_id and o.status = 'vigente' and o.last_import_id is distinct from p_import;
    update public.supplier_offers set status = 'sin-confirmar' where supplier_id = v.supplier_id and status = 'vigente' and last_import_id is distinct from p_import;
    get diagnostics n_gone = row_count;
  end if;
  update public.supplier_imports set status = 'aplicada', applied_at = now() where id = p_import;
  return jsonb_build_object('nuevas', n_new, 'actualizadas', n_same, 'publicadas', n_pub, 'ausentes', n_gone);
end $$;

-- Vuelve las ofertas y publicaciones de ese proveedor a como estaban. No toca encargos, ventas ni stock propio.
create function public.undo_import(p_import uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.supplier_imports; c record; v_product uuid;
begin
  perform private.only_admin();
  select * into v from public.supplier_imports where id = p_import and status = 'aplicada' for update;
  if not found then raise exception 'esa lista no está aplicada' using errcode = 'P0001'; end if;
  if exists (select 1 from public.supplier_imports where supplier_id = v.supplier_id and status = 'aplicada' and version > v.version) then
    raise exception 'primero deshacé la lista más nueva de este proveedor' using errcode = 'P0001';
  end if;
  for c in select * from private.import_changes where import_id = p_import order by id desc loop
    select product_id into v_product from public.supplier_offers where id = c.offer_id;
    if c.offer_before is null then
      update public.supplier_offers set status = 'no-disponible' where id = c.offer_id;
      update public.products set published = false where id = v_product;
    else
      update public.supplier_offers o set (color, battery_pct, cosmetic, repairs, notes, supplier_ref, cost_usd, favorite, status, valid_until, confirmed_at, last_import_id) =
        (select b.color, b.battery_pct, b.cosmetic, b.repairs, b.notes, b.supplier_ref, b.cost_usd, b.favorite, b.status, b.valid_until, b.confirmed_at, b.last_import_id
         from jsonb_populate_record(null::public.supplier_offers, c.offer_before) b) where o.id = c.offer_id;
      if c.product_before is not null then
        update public.products set price_usd = (c.product_before ->> 'price_usd')::numeric, published = (c.product_before ->> 'published')::boolean, color = c.product_before ->> 'color',
          battery_pct = (c.product_before ->> 'battery_pct')::integer, cosmetic = c.product_before ->> 'cosmetic', repair_history = c.product_before ->> 'repair_history' where id = v_product;
      elsif c.offer_before ->> 'product_id' is null then
        update public.products set published = false where id = v_product;
      end if;
    end if;
  end loop;
  delete from public.offer_costs where import_id = p_import;
  delete from public.supply_decisions where import_id = p_import;
  delete from private.import_changes where import_id = p_import;
  update public.supplier_imports set status = 'deshecha' where id = p_import;
end $$;

-- Publicar, retirar, reconfirmar o marcar una oferta ya importada.
create function public.update_offer(p_offer uuid, p_action text, p_price numeric default null, p_valid_until timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.only_admin();
  if p_action = 'publicar' then perform private.publish_offer(p_offer, p_price);
  elsif p_action = 'retirar' then
    update public.products set published = false where id = (select product_id from public.supplier_offers where id = p_offer);
    insert into public.supply_decisions (actor, offer_id, decision) values (private.uid(), p_offer, 'retirado');
  elsif p_action = 'confirmar' then
    if p_valid_until is null or p_valid_until <= now() then raise exception 'indicá hasta cuándo vale la confirmación' using errcode = 'P0001'; end if;
    update public.supplier_offers set status = 'vigente', valid_until = p_valid_until, confirmed_at = now() where id = p_offer;
  elsif p_action = 'agotar' then
    update public.supplier_offers set status = 'no-disponible' where id = p_offer;
  elsif p_action = 'favorito' then
    insert into public.supply_decisions (actor, offer_id, decision) select private.uid(), id, case when favorite then 'quita-favorito' else 'favorito' end from public.supplier_offers where id = p_offer;
    update public.supplier_offers set favorite = not favorite where id = p_offer;
  else raise exception 'acción desconocida' using errcode = 'P0001';
  end if;
end $$;

-- Crea la unidad física de algo que era una oferta.
create function private.unit_from_offer(p_offer uuid, p_origin text, p_cost numeric, p_price numeric, p_day date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.supplier_offers; v_sku text := public.next_sku(); v_id uuid;
begin
  select * into o from public.supplier_offers where id = p_offer for update;
  insert into public.products (sku, slug, origin, model_id, storage_gb, color, condition, battery_pct, cosmetic, repair_history, price_usd, status)
  values (v_sku, o.model_id || '-' || lower(v_sku), p_origin, o.model_id, o.storage_gb, coalesce(o.color, 'A confirmar'), o.condition, o.battery_pct, o.cosmetic, o.repairs, p_price, 'en-revision')
  returning id into v_id;
  insert into public.product_internal (product_id, cost_usd, acquired_on, supplier)
  values (v_id, p_cost, p_day, (select name from public.suppliers where id = o.supplier_id));
  -- Un usado es una sola unidad: si ya lo compramos, el proveedor no lo tiene más.
  if o.condition = 'usado' then
    update public.supplier_offers set status = 'no-disponible' where id = p_offer;
    update public.products set published = false where id = o.product_id;
  end if;
  return v_id;
end $$;
create function public.acquire_offer(p_offer uuid, p_cost numeric, p_day date) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform private.only_admin();
  if p_cost is null or p_cost <= 0 or p_day is null or p_day > private.today() then raise exception 'revisá el costo y la fecha de compra' using errcode = 'P0001'; end if;
  return private.unit_from_offer(p_offer, 'propio', p_cost, null, p_day);
end $$;

-- ---------- Encargos ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default private.reference('E'),
  lead_id uuid not null references public.leads (id),
  offer_id uuid not null references public.supplier_offers (id),
  -- Foto del momento: lo que cambie después en la lista no altera lo acordado.
  model_id text not null, storage_gb integer not null, color text, condition text not null, battery_pct integer,
  price_usd numeric(10, 2) not null check (price_usd > 0),
  status text not null default 'solicitud' check (status in ('solicitud', 'verificando', 'disponibilidad-confirmada', 'pendiente-sena', 'sena-acreditada', 'pedido-realizado',
    'en-traslado', 'recibido', 'en-revision', 'listo-para-retirar', 'entregado', 'cancelado', 'incidencia', 'devolucion-pendiente', 'devolucion-realizada')),
  availability_confirmed_at timestamptz,
  deposit_amount numeric(14, 2) check (deposit_amount > 0),
  deposit_currency text check (deposit_currency in ('USD', 'ARS', 'USDT')),
  -- Equivalente acordado en dólares: con esto se calcula el saldo.
  deposit_usd numeric(10, 2) check (deposit_usd > 0),
  deposit_evidence text check (length(trim(deposit_evidence)) between 3 and 300),
  deposit_credited_at timestamptz,
  deposit_verified_by uuid references public.profiles (id),
  estimated_on date,
  unit_id uuid unique references public.products (id),
  delivered_on date,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  check (deposit_usd <= price_usd),
  check ((deposit_amount is null) = (deposit_credited_at is null) and (deposit_amount is null) = (deposit_usd is null)
    and (deposit_amount is null) = (deposit_evidence is null) and (deposit_amount is null) = (deposit_currency is null)),
  -- Nunca se pide una seña sin disponibilidad confirmada.
  check (status <> 'pendiente-sena' or availability_confirmed_at is not null)
);
create index on public.orders (status);
create index on public.orders (lead_id);
create table public.order_internal (
  order_id uuid primary key references public.orders (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id),
  cost_usd numeric(10, 2) not null check (cost_usd > 0)
);
create table public.order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null, note text check (length(note) <= 300), actor uuid, at timestamptz not null default now()
);
create index on public.order_history (order_id);

create function public.create_order(p_offer uuid, p_product uuid, p_lead uuid, p_price numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.supplier_offers; v_id uuid; v_published numeric;
begin
  if not private.has_role('admin', 'vendedor') then raise exception 'sin permiso' using errcode = '42501'; end if;
  if exists (select 1 from public.products where id = p_product and origin <> 'proveedor') then
    raise exception 'ese equipo es de entrega inmediata: se vende directo, sin seña' using errcode = 'P0001';
  end if;
  select * into o from public.supplier_offers where (p_offer is not null and id = p_offer) or (p_offer is null and product_id = p_product);
  if not found or o.status = 'no-disponible' then raise exception 'esa oferta ya no está' using errcode = 'P0001'; end if;
  select price_usd into v_published from public.products where id = o.product_id and published;
  if not private.has_role('admin') and p_price is distinct from v_published then
    raise exception 'un precio distinto al publicado lo autoriza un administrador' using errcode = 'P0001';
  end if;
  insert into public.orders (lead_id, offer_id, model_id, storage_gb, color, condition, battery_pct, price_usd, created_by)
  values (p_lead, o.id, o.model_id, o.storage_gb, o.color, o.condition, o.battery_pct, p_price, private.uid()) returning id into v_id;
  insert into public.order_internal (order_id, supplier_id, cost_usd) values (v_id, o.supplier_id, o.cost_usd);
  insert into public.order_history (order_id, status, actor) values (v_id, 'solicitud', private.uid());
  return v_id;
end $$;

-- Único camino para mover un encargo. "Entregado" no está: lo pone el registro de la venta.
create function public.advance_order(p_order uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.orders; v_to text := p ->> 'status'; v_note text := nullif(trim(p ->> 'note'), ''); v_unit uuid; v_at timestamptz := (p ->> 'credited_at')::timestamptz;
  v_next jsonb := '{
    "solicitud": ["verificando", "disponibilidad-confirmada", "cancelado"],
    "verificando": ["disponibilidad-confirmada", "incidencia", "cancelado"],
    "disponibilidad-confirmada": ["pendiente-sena", "incidencia", "cancelado"],
    "pendiente-sena": ["sena-acreditada", "incidencia", "cancelado"],
    "sena-acreditada": ["pedido-realizado", "incidencia", "devolucion-pendiente", "cancelado"],
    "pedido-realizado": ["en-traslado", "recibido", "incidencia", "devolucion-pendiente", "cancelado"],
    "en-traslado": ["recibido", "incidencia"],
    "recibido": ["en-revision", "incidencia"],
    "en-revision": ["listo-para-retirar", "incidencia"],
    "listo-para-retirar": ["incidencia", "devolucion-pendiente", "cancelado"],
    "incidencia": ["verificando", "pedido-realizado", "en-revision", "devolucion-pendiente", "cancelado"],
    "devolucion-pendiente": ["devolucion-realizada"]}';
begin
  if not private.has_role('admin', 'vendedor') then raise exception 'sin permiso' using errcode = '42501'; end if;
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'encargo inexistente' using errcode = 'P0002'; end if;
  if not coalesce(v_next -> v.status ? v_to, false) then raise exception 'ese paso no corresponde desde el estado actual' using errcode = 'P0001'; end if;
  if v_to = 'pedido-realizado' and v.deposit_usd is null then raise exception 'primero tiene que estar acreditada la seña' using errcode = 'P0001'; end if;
  if v_to = 'pedido-realizado' and v.unit_id is not null then raise exception 'el equipo de este encargo ya se recibió' using errcode = 'P0001'; end if;
  if v_to = 'en-revision' and v.status = 'incidencia' and v.unit_id is null then raise exception 'todavía no se recibió el equipo' using errcode = 'P0001'; end if;
  if v_to = 'verificando' and v.unit_id is not null then raise exception 'el equipo de este encargo ya se recibió' using errcode = 'P0001'; end if;
  if v_to = 'devolucion-pendiente' and v.deposit_usd is null then raise exception 'no hay ninguna seña para devolver' using errcode = 'P0001'; end if;
  if v_to in ('incidencia', 'devolucion-pendiente', 'devolucion-realizada') and v_note is null then raise exception 'contá qué pasó' using errcode = 'P0001'; end if;
  if v_to = 'cancelado' and v.deposit_usd is not null and v_note is null then raise exception 'anotá qué se acordó con la seña' using errcode = 'P0001'; end if;

  if v_to = 'disponibilidad-confirmada' then update public.orders set availability_confirmed_at = now() where id = p_order;
  elsif v_to = 'verificando' then update public.orders set availability_confirmed_at = null where id = p_order;
  elsif v_to = 'sena-acreditada' then
    if p ->> 'evidence' is null or v_at is null or v_at > now() + interval '1 minute' then
      raise exception 'la seña necesita importe, fecha de acreditación y cómo se verificó' using errcode = 'P0001';
    end if;
    update public.orders set deposit_amount = (p ->> 'amount')::numeric, deposit_currency = p ->> 'currency', deposit_usd = (p ->> 'usd')::numeric, deposit_evidence = p ->> 'evidence',
      deposit_credited_at = v_at, deposit_verified_by = private.uid(), estimated_on = (p ->> 'estimated_on')::date where id = p_order;
  elsif v_to = 'recibido' then
    v_unit := private.unit_from_offer(v.offer_id, 'encargo', (select cost_usd from public.order_internal where order_id = p_order), v.price_usd, private.today());
    -- La unidad es la del pedido, aunque la oferta haya cambiado después.
    update public.products set model_id = v.model_id, storage_gb = v.storage_gb, color = coalesce(v.color, color), condition = v.condition, battery_pct = v.battery_pct where id = v_unit;
    update public.orders set unit_id = v_unit where id = p_order;
  end if;
  if p ? 'estimated_on' and v_to <> 'sena-acreditada' then update public.orders set estimated_on = (p ->> 'estimated_on')::date where id = p_order; end if;
  if v_to = 'listo-para-retirar' then update public.products set status = 'reservado' where id = v.unit_id; end if;
  update public.orders set status = v_to where id = p_order;
  -- Si el equipo ya estaba en Luzu, pasa a ser stock propio, a revisar.
  if v_to in ('cancelado', 'devolucion-pendiente') and v.unit_id is not null then
    update public.products set origin = 'propio', status = 'en-revision' where id = v.unit_id;
  end if;
  insert into public.order_history (order_id, status, note, actor) values (p_order, v_to, v_note, private.uid());
end $$;

create function private.order_sale() returns trigger language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  select * into v from public.orders where unit_id = new.product_id and status not in ('cancelado', 'devolucion-pendiente', 'devolucion-realizada') for update;
  if not found then return new; end if;
  if tg_op = 'INSERT' then
    if v.status <> 'listo-para-retirar' then raise exception 'el encargo todavía no está listo para retirar' using errcode = 'P0001'; end if;
    if new.lead_id is distinct from v.lead_id then raise exception 'ese equipo es un encargo de otro cliente' using errcode = 'P0001'; end if;
    if new.price_usd is distinct from v.price_usd and not private.has_role('admin') then raise exception 'el precio es el que se acordó en el encargo' using errcode = 'P0001'; end if;
    update public.orders set status = 'entregado', delivered_on = new.sold_on where id = v.id;
    insert into public.order_history (order_id, status, actor) values (v.id, 'entregado', private.uid());
  elsif old.voided_at is null and new.voided_at is not null then
    update public.orders set status = 'en-revision', delivered_on = null where id = v.id;
    insert into public.order_history (order_id, status, note, actor) values (v.id, 'en-revision', 'Se anuló la venta', private.uid());
  end if;
  return new;
end $$;
create trigger order_sale before insert or update of voided_at on public.sales for each row execute function private.order_sale();

create or replace function public.erase_lead(p_lead uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.only_admin();
  delete from public.requests where lead_id = p_lead;
  delete from public.appointments where lead_id = p_lead;
  delete from public.interactions where lead_id = p_lead;
  delete from public.consents where lead_id = p_lead;
  update public.repair_orders set fault = 'Eliminado', public_note = null, internal_note = null where lead_id = p_lead;
  update public.order_history set note = null where order_id in (select id from public.orders where lead_id = p_lead);
  update public.orders set deposit_evidence = 'Eliminado' where lead_id = p_lead and deposit_evidence is not null;
  update public.leads set name = null, instagram_username = null, phone = null, notes = null, intent = null, outcome = null,
    product_interest = null, budget_usd = null, next_follow_up = null where id = p_lead;
end $$;

-- ---------- Indicadores ----------
-- Lo que pasó en un período: se puede comparar con el anterior.
create function public.supply_flow(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.only_admin();
  return (with s as (
      select x.price_usd, x.price_usd - private.unit_cost(x.product_id, 'infinity') - coalesce(i.fees_usd, 0) as profit, p.origin, p.model_id, n.supplier, p.id
      from public.sales x join public.products p on p.id = x.product_id left join public.product_internal n on n.product_id = p.id left join public.sale_internal i on i.sale_id = x.id
      where x.voided_at is null and x.sold_on between p_from and p_to
    ), d as (select deposit_usd from public.orders where (deposit_credited_at at time zone 'America/Argentina/Buenos_Aires')::date between p_from and p_to)
    select jsonb_build_object(
      'ownSales', (select count(*) from s where origin in ('propio', 'permuta')), 'ownRevenue', (select coalesce(sum(price_usd), 0) from s where origin in ('propio', 'permuta')),
      'orderSales', (select count(*) from s where origin = 'encargo'), 'orderRevenue', (select coalesce(sum(price_usd), 0) from s where origin = 'encargo'),
      'deposits', (select count(*) from d), 'depositsUsd', (select coalesce(sum(deposit_usd), 0) from d),
      'orders', (select count(*) from public.orders where (created_at at time zone 'America/Argentina/Buenos_Aires')::date between p_from and p_to),
      'bySupplier', (select coalesce(jsonb_agg(t order by t.profit desc), '[]') from (select coalesce(supplier, 'Sin proveedor') as name, count(*) as units, sum(price_usd) as revenue, sum(profit) as profit from s group by 1) t),
      'byModel', (select coalesce(jsonb_agg(t order by t.profit desc), '[]') from (select model_id as name, count(*) as units, sum(price_usd) as revenue, sum(profit) as profit from s group by 1) t)));
end $$;
-- Cómo está todo ahora.
create function public.supply_now() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.only_admin();
  return (with u as (
      select p.id from public.products p where p.origin in ('propio', 'permuta') and p.deleted_at is null and p.status <> 'vendido'
    ), o as (select * from public.orders where status not in ('solicitud', 'verificando', 'entregado', 'cancelado', 'devolucion-pendiente', 'devolucion-realizada'))
    select jsonb_build_object(
    'units', (select count(*) from u), 'capital', (select coalesce(sum(private.unit_cost(id, 'infinity')), 0) from u),
    'offers', (select count(*) from public.supplier_offers where status = 'vigente' and valid_until > now()),
    'published', (select count(*) from public.products p where p.origin = 'proveedor' and p.published and p.status = 'disponible' and p.deleted_at is null and private.offer_live(p.id)),
    'toConfirm', (select count(*) from public.supplier_offers where status = 'sin-confirmar' or (status = 'vigente' and valid_until <= now())),
    'pendingDeposit', (select count(*) from public.orders where status = 'pendiente-sena'),
    'credited', (select count(*) from public.orders where status = 'sena-acreditada'),
    'toReceive', (select count(*) from public.orders where status in ('sena-acreditada', 'pedido-realizado', 'en-traslado')),
    'dueToday', (select count(*) from o where estimated_on <= private.today()), 'dueTomorrow', (select count(*) from o where estimated_on = private.today() + 1),
    'balance', (select coalesce(sum(price_usd - coalesce(deposit_usd, 0)), 0) from o where deposit_usd is not null),
    'suppliers', (select coalesce(jsonb_agg(t order by t.name), '[]') from (select s.name, i.applied_at, i.valid_until, i.valid_until <= now() as expired from public.suppliers s
       left join lateral (select applied_at, valid_until from public.supplier_imports where supplier_id = s.id and status = 'aplicada' order by version desc limit 1) i on true where s.active) t))
);
end $$;
-- Señales para puntuar, solo con datos propios de los últimos 180 días.
create function public.supply_signals() returns table (model_id text, inquiries bigint, sold bigint, days numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.only_admin();
  return query
    with q as (
      select p.model_id as m, count(*) as n from public.events e join public.products p on p.sku = e.sku
      where e.type in ('whatsapp_click', 'instagram_click') and e.at > now() - interval '180 days' group by 1
    ), v as (
      select p.model_id as m, count(*) as n, avg(s.sold_on - i.acquired_on) as d from public.sales s join public.products p on p.id = s.product_id
      left join public.product_internal i on i.product_id = p.id where s.voided_at is null and s.sold_on > private.today() - 180 group by 1
    )
    select coalesce(q.m, v.m), coalesce(q.n, 0), coalesce(v.n, 0), v.d from q full join v on v.m = q.m;
end $$;
-- Qué rindió lo publicado de proveedores, por modelo. No dice nada de lo que nunca se publicó.
create function public.supply_results() returns table (model_id text, published bigint, views bigint, inquiries bigint, orders bigint, sold bigint, profit numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.only_admin();
  return query
    with p as (select x.id, x.sku, x.model_id as m, o.id as offer from public.products x join public.supplier_offers o on o.product_id = x.id),
    e as (select p.m, count(*) filter (where v.type = 'view_item') as views, count(*) filter (where v.type in ('whatsapp_click', 'instagram_click')) as asks from p join public.events v on v.sku = p.sku group by 1),
    r as (select o.model_id as m, count(*) as n, count(s.id) as won, sum(s.price_usd - private.unit_cost(s.product_id, 'infinity')) as gain
      from public.orders o left join public.sales s on s.product_id = o.unit_id and s.voided_at is null group by 1),
    c as (select p.m, count(*) as n from p group by 1)
    select coalesce(c.m, r.m), coalesce(c.n, 0), coalesce(e.views, 0), coalesce(e.asks, 0), coalesce(r.n, 0), coalesce(r.won, 0), coalesce(r.gain, 0)
    from c full join r on r.m = c.m left join e on e.m = coalesce(c.m, r.m) order by 6 desc, 5 desc, 4 desc;
end $$;
alter table public.events drop constraint events_type_check;
alter table public.events add constraint events_type_check check (type in ('whatsapp_click', 'instagram_click', 'share', 'advisor_completed', 'view_item'));

-- ---------- Auditoría, avisos y permisos ----------
create trigger audit after insert or update or delete on public.suppliers for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.price_rules for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.buying_criteria for each row execute function private.audit('id');
create trigger audit after update on public.supply_settings for each row execute function private.audit('only_row');
create trigger audit after insert or update or delete on public.supplier_offers for each row execute function private.audit('id');
create trigger audit after insert or update on public.supplier_imports for each row execute function private.audit('id', 'raw_text', 'raw_file', 'skipped_lines');
create trigger audit after insert or update or delete on public.orders for each row execute function private.audit('id', 'deposit_evidence');
create trigger emit after insert or update on public.orders for each row execute function private.emit('encargo');

do $$
declare t text;
begin
  foreach t in array array['supply_settings', 'price_rules', 'buying_criteria', 'suppliers', 'supplier_imports', 'supplier_offers', 'offer_costs', 'import_items', 'supply_decisions', 'orders', 'order_internal', 'order_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to luzu_equipo', t);
    if t in ('orders', 'order_history') then
      execute format('create policy "lee el equipo" on public.%I for select to luzu_equipo using ((select private.has_role(''admin'', ''vendedor'')))', t);
    else
      execute format('create policy "administra admin" on public.%I for all to luzu_equipo using ((select private.has_role(''admin''))) with check ((select private.has_role(''admin'')))', t);
    end if;
  end loop;
end $$;
alter table private.import_changes enable row level security;
grant insert, update, delete on public.price_rules, public.buying_criteria, public.suppliers, public.import_items to luzu_equipo;
grant update on public.supply_settings to luzu_equipo;
grant insert on public.supplier_imports to luzu_equipo;
-- Aplicar y deshacer tienen su función; a mano solo se corrige la vigencia o se descarta un borrador.
grant update (valid_until, scope, mode, skipped_lines, status) on public.supplier_imports to luzu_equipo;
create function private.import_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  -- Desde la sesión del equipo (sin pasar por las funciones) un borrador solo puede descartarse.
  if current_user = 'luzu_equipo' and (old.status <> 'borrador' or new.status not in ('borrador', 'descartada')) then
    raise exception 'esta lista ya se procesó' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before update on public.supplier_imports for each row execute function private.import_guard();

revoke all on all functions in schema public, private from public;
grant execute on function private.offer_live to luzu_publico, luzu_equipo;
grant execute on function private.import_guard to luzu_equipo;
grant execute on function public.match_import, public.apply_import, public.undo_import, public.update_offer, public.acquire_offer, public.create_order, public.advance_order,
  public.supply_flow, public.supply_now, public.supply_signals, public.supply_results to luzu_equipo;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
    end if;
  end loop;
end $$;
