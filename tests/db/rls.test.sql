\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

set role luzu_app;
create schema t;
grant usage on schema t to public;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALLA: %', label; end if;
  raise notice 'ok  %', label;
end $$;
-- Pasa solo si la sentencia es rechazada con el código esperado.
create function t.denied(stmt text, code text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = code then raise notice 'ok  %', label; return; end if;
    raise exception 'FALLA: % (código %, %)', label, sqlstate, sqlerrm;
  end;
  raise exception 'FALLA: % (se permitió)', label;
end $$;
-- Filas afectadas: con RLS, un UPDATE sin permiso no da error, afecta cero.
create function t.affected(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin execute stmt; get diagnostics n = row_count; return n; end $$;
grant execute on all functions in schema t to public;

insert into public.profiles (id, display_name, role, active) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Vende', 'vendedor', true),
  ('00000000-0000-0000-0000-00000000000d', 'Baja', 'admin', false);

insert into public.products (id, sku, slug, model_id, storage_gb, color, condition, battery_pct, price_usd, status, published, confirmed_at, deleted_at) values
  ('10000000-0000-0000-0000-000000000001', 'T1', 't-1', 'iphone-15', 128, 'x', 'usado', 90, 1, 'disponible', true, now(), null),
  ('10000000-0000-0000-0000-000000000002', 'T2', 't-2', 'iphone-15', 128, 'x', 'usado', 90, 1, 'no-disponible', true, now(), null),
  ('10000000-0000-0000-0000-000000000003', 'T3', 't-3', 'iphone-15', 128, 'x', 'usado', 90, 1, 'reservado', true, now(), null),
  ('10000000-0000-0000-0000-000000000004', 'T4', 't-4', 'iphone-15', 128, 'x', 'usado', 90, 1, 'disponible', false, now(), null),
  ('10000000-0000-0000-0000-000000000005', 'T5', 't-5', 'iphone-15', 128, 'x', 'usado', 90, 1, 'disponible', true, now() - interval '73 hours', null),
  ('10000000-0000-0000-0000-000000000006', 'T6', 't-6', 'iphone-15', 128, 'x', 'usado', 90, 1, 'disponible', true, now(), now());
insert into public.product_internal (product_id, cost_usd) values ('10000000-0000-0000-0000-000000000001', 1);

-- Ninguna tabla sin RLS, ni siquiera las que se agreguen después.
select t.ok(not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity), 'todas las tablas tienen RLS');

-- ===== Alta pública =====
set role luzu_publico;
select public.submit_request('canje', 'C-AAAAA' || n, 'Ana', null, null, '{"modelo":"x"}', 'web-canje', null, null, null, 'origen-0123456789') from generate_series(2, 6) n;
select t.denied($$select public.submit_request('canje','C-BBBBBB','Ana',null,null,'{}','web',null,null,null,'origen-0123456789')$$, 'PT429', 'el sexto envío en una hora se rechaza');
select public.submit_request('servicio', 'S-AAAAAA', 'Leo', '11 5555-1234', null, '{}', 'web-servicio', null, null, null, 'otro-origen-012345');
select t.denied($$select public.submit_request('canje','C-CCCCCC','Ana',null,null, jsonb_build_object('x', repeat('a', 7000)),'web',null,null,null,'grande-0123456789')$$, '23514', 'respuestas enormes se rechazan');
reset role;

-- ===== Anónimo =====
set role luzu_publico;
select t.ok((select array_agg(sku) from public.products) = array['T1'], 'anónimo ve solo disponible, publicado, vigente y no borrado');
select t.denied('select * from public.product_internal', '42501', 'anónimo no lee costos');
select t.denied('select * from public.leads', '42501', 'anónimo no lee clientes');
select t.denied('select * from public.requests', '42501', 'anónimo no lee solicitudes');
select t.denied('select * from public.audit_log', '42501', 'anónimo no lee auditoría');
select t.denied('select * from public.profiles', '42501', 'anónimo no lee perfiles');
select t.denied('select * from private.request_origins', '42501', 'anónimo no lee orígenes');
select t.denied('update public.products set price_usd = 2', '42501', 'anónimo no edita precios');
select t.denied('select origin from public.products', '42501', 'el público no ve si la unidad es de un proveedor');
select t.denied('select * from private.login_lookup($$x$$)', '42501', 'el público no consulta credenciales');
select t.denied('select public.metrics(current_date, current_date)', '42501', 'el público no ve indicadores');
select t.denied($$select public.set_product_status('10000000-0000-0000-0000-000000000001','reservado')$$, '42501', 'anónimo no cambia estados');
reset role;
reset role; set role anon;
select t.denied('select * from public.products', '42501', 'la API abierta de Supabase no lee nada');
select t.denied('select public.free_slots()', '42501', 'la API abierta de Supabase no ejecuta funciones');
reset role;

-- ===== Cuenta sin perfil, y admin dado de baja =====
set role luzu_equipo;
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000c', false) \g /dev/null
select t.ok((select count(*) from public.products) = 0, 'cuenta sin perfil no ve inventario');
select t.ok((select count(*) from public.leads) = 0, 'cuenta sin perfil no ve clientes');
select t.denied($$insert into public.profiles values ('00000000-0000-0000-0000-00000000000c','yo','admin')$$, '42501', 'nadie se hace admin solo');
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000d', false) \g /dev/null
select t.ok((select count(*) from public.leads) = 0, 'admin dado de baja pierde el acceso');

-- ===== Vendedor =====
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000b', false) \g /dev/null
select t.ok((select count(*) from public.products) = 6, 'vendedor ve todo el inventario');
select t.ok((select count(*) from public.product_internal) = 0, 'vendedor no ve costos');
select t.ok((select count(*) from public.audit_log) = 0, 'vendedor no ve auditoría');
select t.ok(t.affected('update public.products set price_usd = 2') = 0, 'vendedor no cambia precios');
select t.ok(t.affected($$update public.profiles set role = 'admin'$$) = 0, 'vendedor no se asciende');
select t.ok(t.affected('delete from public.leads') = 0, 'vendedor no borra clientes');
select t.denied($$select public.set_product_status('10000000-0000-0000-0000-000000000001','vendido')$$, 'P0001', 'no se marca vendido sin registrar la venta');
select public.set_product_status('10000000-0000-0000-0000-000000000001', 'reservado');
select t.denied($$select public.set_product_status('10000000-0000-0000-0000-000000000001','regalado')$$, '23514', 'estado inexistente se rechaza');
select t.ok((select count(*) from public.requests) = 6, 'vendedor ve solicitudes');
select t.denied($$update public.requests set quote_usd = 100$$, '23514', 'pendiente no admite importe');
select t.denied($$update public.requests set quote_status = 'definitiva', quote_usd = 100$$, '23514', 'definitiva exige revisión registrada');
select t.ok(t.affected($$update public.requests set quote_status = 'preliminar', quote_usd = 100 where reference = 'C-AAAAA2'$$) = 1, 'vendedor registra una preliminar');
select t.denied($$update public.requests set answers = '{}'$$, '42501', 'nadie reescribe lo que dijo el cliente');
reset role;

set role luzu_publico;
select t.ok((select count(*) from public.products) = 0, 'lo reservado sale del catálogo al instante');
reset role;

-- ===== Admin =====
set role luzu_equipo;
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000a', false) \g /dev/null
select t.ok((select count(*) from public.product_internal) = 1, 'admin ve costos');
select t.ok(t.affected($$update public.products set price_usd = 5 where sku = 'T1'$$) = 1, 'admin cambia precios');
select t.ok((select before ->> 'price_usd' = '1.00' and after ->> 'price_usd' = '5.00' and actor = '00000000-0000-0000-0000-00000000000a'
  from public.audit_log where table_name = 'products' order by id desc limit 1), 'el cambio de precio queda auditado con autor');
select t.ok(exists (select 1 from public.audit_log where actor = '00000000-0000-0000-0000-00000000000b' and after ->> 'status' = 'reservado'), 'el cambio de estado del vendedor queda auditado');
select t.denied('delete from public.audit_log', '42501', 'ni el admin borra auditoría');
select t.denied('delete from public.products', '42501', 'los productos no se borran físicamente');
select t.denied($$insert into public.testimonials (author, quote, source_url, published) values ('a','b','https://x.test',true)$$, '23514', 'testimonio sin autorización no se publica');
select t.denied($$insert into public.products (sku, slug, model_id, storage_gb, color, condition, price_usd, published) values ('U','u','x',1,'x','usado',1,true)$$, '23514', 'usado sin batería no se publica');
select t.ok(t.affected($$delete from public.leads where name = 'Ana'$$) = 5, 'admin elimina clientes');
select t.ok((select count(*) from public.requests) = 1, 'con el cliente se eliminan sus solicitudes');
select t.ok(not exists (select 1 from public.audit_log where before::text || after::text ~ 'Ana|modelo'
  or before::text ~ 'Ana|"modelo"' or after::text ~ 'Ana|"modelo"'), 'la auditoría no conserva datos del cliente');
reset role;
