\set ON_ERROR_STOP on
set client_min_messages = notice;
-- Corre después de operacion.test.sql. Proveedores, listas, ofertas y encargos.
set role luzu_equipo;
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000a', false) \g /dev/null
insert into public.suppliers (id, name) values ('50000000-0000-0000-0000-000000000001', 'PROV-A'), ('50000000-0000-0000-0000-000000000002', 'PROV-B');
insert into public.product_internal (product_id, cost_usd, acquired_on) values ('20000000-0000-0000-0000-000000000003', 400, private.today()) on conflict do nothing;
create function pg_temp.lista(p_id text, p_version int, p_scope text, p_mode text, p_text text, p_days int default 1) returns uuid language sql as $$
  insert into public.supplier_imports (id, supplier_id, version, source, scope, mode, star_source, raw_text, listed_on, valid_until, created_by)
  values (p_id::uuid, '50000000-0000-0000-0000-000000000001', p_version, 'texto', p_scope, p_mode, 'propias', p_text, private.today(), now() + make_interval(days => p_days), private.uid()) returning id $$;
create function pg_temp.fila(p_import uuid, p_pos int, p_model text, p_color text, p_cond text, p_bat int, p_cost numeric, p_price numeric, p_sel text default 'seleccionado') returns void language sql as $$
  insert into public.import_items (import_id, position, raw, model_id, storage_gb, color, condition, battery_pct, cost, currency, cost_usd, price_usd, selection)
  values (p_import, p_pos, 'x', p_model, 128, p_color, p_cond, p_bat, p_cost, 'USD', p_cost, p_price, p_sel) $$;
create function pg_temp.capital() returns numeric language sql as $$ select (public.metrics(private.today(), private.today()) ->> 'capital')::numeric $$;
select pg_temp.capital() as capital0 \gset
select set_config('t.capital', :'capital0', false) \g /dev/null

-- Primera lista
select pg_temp.lista('60000000-0000-0000-0000-000000000001', 1, 'completa', 'marcados', 'lista 1') as l1 \gset
select pg_temp.fila(:'l1', 0, 'iphone-16', 'Negro', 'nuevo', null, 700, 800), pg_temp.fila(:'l1', 1, 'iphone-13', 'Azul', 'usado', 88, 300, 380), pg_temp.fila(:'l1', 2, 'iphone-14', 'Rojo', 'usado', 90, 350, null, 'pendiente') \g /dev/null
select public.match_import(:'l1') \g /dev/null
update public.import_items set issues = '{Confirmá: costo}' where import_id = :'l1' and position = 0;
select t.denied($$select public.apply_import('60000000-0000-0000-0000-000000000001', '{}')$$, 'P0001', 'no se publica lo que tiene dudas sin revisar');
update public.import_items set reviewed = true where import_id = :'l1' and position = 0;
select t.ok((select r ->> 'publicadas' = '2' and r ->> 'nuevas' = '3' from public.apply_import(:'l1', '{}') r), 'publica lo elegido y guarda el resto como información interna');
select t.ok((select count(*) from public.products where origin = 'proveedor' and published and sku like 'LZ%') = 2, 'lo no elegido no genera publicación');
select t.ok(pg_temp.capital() = current_setting('t.capital')::numeric, 'una oferta de proveedor no suma capital');
select t.ok((public.supply_now() ->> 'offers')::int = 3 and (public.supply_now() ->> 'published')::int = 2, 'el tablero cuenta ofertas y publicaciones aparte');
select t.denied($$insert into public.supplier_imports (supplier_id, version, source, scope, mode, star_source, raw_text, listed_on, valid_until, created_by)
  values ('50000000-0000-0000-0000-000000000001', 9, 'texto', 'completa', 'todo', 'ninguna', 'lista 1', private.today(), now() + interval '1 day', private.uid())$$, '23505', 'la misma lista no se importa dos veces');
select t.denied($$update public.supplier_imports set status = 'aplicada', valid_until = now() where id = '60000000-0000-0000-0000-000000000001'$$, 'P0001', 'una lista aplicada no se edita a mano');
reset role; set role luzu_publico;
select t.ok((select count(*) = 2 and bool_and(delivery = 'por-encargo') from public.products where sku like 'LZ%'), 'el público las ve, siempre por encargo');
select t.denied('select cost_usd from public.supplier_offers', '42501', 'el público no ve costos ni ofertas');
select t.denied('select name from public.suppliers', '42501', 'el público no ve proveedores');
select t.denied('select * from public.buying_criteria', '42501', 'el público no ve el criterio de compra');
select t.denied('select * from public.price_rules', '42501', 'el público no ve reglas de precio');
select t.denied('select * from public.orders', '42501', 'el público no ve encargos');
reset role;
update public.supplier_offers set valid_until = now() - interval '1 minute';
set role luzu_publico;
select t.ok(not exists (select 1 from public.products where delivery = 'por-encargo'), 'una lista vencida saca los equipos de la web');
reset role;
update public.supplier_offers set valid_until = now() + interval '1 day';
set role luzu_equipo;
select t.denied($$update public.products set origin = 'propio' where origin = 'proveedor' and sku like 'LZ%'$$, 'P0001', 'una oferta no se vuelve entrega inmediata cambiándole el origen');
select t.denied($$update public.products set delivery = 'inmediata' where origin = 'proveedor'$$, '428C9', 'la modalidad de entrega no se escribe a mano');

-- Lista parcial: no toca el resto
select pg_temp.lista('60000000-0000-0000-0000-000000000002', 2, 'parcial', 'actualizar', 'lista 2') as l2 \gset
select pg_temp.fila(:'l2', 0, 'iphone-16', 'negro', 'nuevo', null, 650, 760) \g /dev/null
select public.match_import(:'l2') \g /dev/null
select t.ok((select match_kind from public.import_items where import_id = :'l2') = 'misma', 'un nuevo igual es la misma oferta');
select public.apply_import(:'l2', '{}') \g /dev/null
select t.ok((select count(*) from public.supplier_offers where status = 'vigente') = 3 and (select price_usd from public.products where model_id = 'iphone-16' and origin = 'proveedor' and published and sku like 'LZ%') = 760, 'una lista parcial actualiza lo suyo y no elimina el resto');

-- Lista completa: lo ausente sale; un usado parecido no se asume igual
select pg_temp.lista('60000000-0000-0000-0000-000000000003', 3, 'completa', 'marcados', 'lista 3') as l3 \gset
select pg_temp.fila(:'l3', 0, 'iphone-13', 'Azul', 'usado', 88, 310, 390) \g /dev/null
select public.match_import(:'l3') \g /dev/null
select t.ok((select match_kind from public.import_items where import_id = :'l3') = 'dudosa', 'dos usados con mismo modelo, color y batería no se dan por la misma unidad');
select t.denied($$select public.apply_import('60000000-0000-0000-0000-000000000003', '{}')$$, 'P0001', 'sin resolver la duda no se aplica');
update public.import_items set match_kind = 'misma', match_reviewed = true where import_id = :'l3';
select t.ok((select r ->> 'ausentes' = '2' from public.apply_import(:'l3', '{}') r), 'una lista completa detecta lo que dejó de aparecer');
reset role; set role luzu_publico;
select t.ok((select count(*) from public.products where delivery = 'por-encargo') = 1, 'lo que dejó de aparecer no sigue ofrecido');
reset role; set role luzu_equipo;
select t.ok((select status from public.products where sku = 'V3') = 'disponible' and pg_temp.capital() = current_setting('t.capital')::numeric, 'ninguna lista toca el stock propio');
select t.denied($$select public.undo_import('60000000-0000-0000-0000-000000000001')$$, 'P0001', 'se deshace de la más nueva a la más vieja');
select public.undo_import(:'l3') \g /dev/null
select t.ok((select count(*) from public.supplier_offers where status = 'vigente') = 3 and (select cost_usd from public.supplier_offers where model_id = 'iphone-13') = 300 and (select price_usd from public.products where model_id = 'iphone-13' and origin = 'proveedor') = 380, 'deshacer devuelve costos, precios y vigencias');
select t.ok((select count(*) from public.supply_decisions where decision = 'no-elegido') = 1, 'queda registro de lo que se eligió y lo que no');

-- Encargos
select id as offer from public.supplier_offers where model_id = 'iphone-13' \gset
select set_config('t.product', product_id::text, false), set_config('t.offer', id::text, false) from public.supplier_offers where model_id = 'iphone-13' \g /dev/null
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000b', false) \g /dev/null
select t.ok((select count(*) from public.supplier_offers) + (select count(*) from public.suppliers) + (select count(*) from public.supplier_imports) + (select count(*) from public.buying_criteria) = 0, 'el vendedor no ve proveedores, listas ni costos');
select t.denied($$select public.apply_import('60000000-0000-0000-0000-000000000003', '{}')$$, '42501', 'el vendedor no aplica listas');
select t.denied($$select public.update_offer(current_setting('t.offer')::uuid, 'publicar', 1)$$, '42501', 'el vendedor no publica ofertas');
select t.denied($$select public.supply_now()$$, '42501', 'el vendedor no ve el tablero de proveedores');
select t.denied($$select public.create_order(null, '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 500)$$, 'P0001', 'un equipo propio nunca pide seña');
select t.denied($$select public.create_order(null, current_setting('t.product')::uuid, '30000000-0000-0000-0000-000000000001', 100)$$, 'P0001', 'el vendedor no cambia el precio publicado');
select public.create_order(null, current_setting('t.product')::uuid, '30000000-0000-0000-0000-000000000001', 380) as pedido \gset
select set_config('t.order', :'pedido', false) \g /dev/null
select t.ok((select count(*) from public.order_internal) = 0, 'el vendedor no ve el costo del encargo');
select t.denied($$select public.advance_order(current_setting('t.order')::uuid, '{"status":"pendiente-sena"}')$$, 'P0001', 'no se pide seña antes de confirmar disponibilidad');
select t.denied($$update public.orders set status = 'pendiente-sena'$$, '42501', 'nadie saltea los pasos escribiendo la tabla');
select public.advance_order(:'pedido', '{"status":"disponibilidad-confirmada"}'), public.advance_order(:'pedido', '{"status":"pendiente-sena"}') \g /dev/null
select t.denied($$select public.advance_order(current_setting('t.order')::uuid, '{"status":"pedido-realizado"}')$$, 'P0001', 'no se pide al proveedor sin la seña acreditada');
select t.denied($$select public.advance_order(current_setting('t.order')::uuid, '{"status":"sena-acreditada","amount":100,"currency":"USD","usd":100}')$$, 'P0001', 'una seña sin verificar no se acredita');
select public.advance_order(:'pedido', jsonb_build_object('status', 'sena-acreditada', 'amount', 100, 'currency', 'USD', 'usd', 100, 'evidence', 'vista en la cuenta', 'credited_at', now(), 'estimated_on', private.today())) \g /dev/null
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000a', false) \g /dev/null
select t.ok((public.metrics(private.today(), private.today()) ->> 'salesRevenue')::numeric = 0 and (public.supply_now() ->> 'balance')::numeric = 280 and (public.supply_flow(private.today(), private.today()) ->> 'depositsUsd')::numeric = 100, 'la seña no es una venta: queda como cobro con saldo pendiente');
reset role;
update public.supplier_offers set cost_usd = 999 where id = :'offer'; -- una lista posterior cambia el costo
set role luzu_equipo;
select public.advance_order(:'pedido', '{"status":"pedido-realizado"}'), public.advance_order(:'pedido', '{"status":"recibido"}') \g /dev/null
select unit_id as unidad from public.orders where id = :'pedido' \gset
select set_config('t.unit', :'unidad', false) \g /dev/null
select t.ok((select origin = 'encargo' and not published and status = 'en-revision' from public.products where id = :'unidad') and pg_temp.capital() = current_setting('t.capital')::numeric, 'al recibirlo nace la unidad, sin publicarse ni contar como capital propio');
select t.denied($$update public.products set published = true where id = current_setting('t.unit')::uuid$$, '23514', 'lo traído para un cliente no se ofrece a otro');
select t.denied($$select public.register_sale(jsonb_build_object('product_id', current_setting('t.unit'), 'price', 380, 'payment', 'usd', 'evidence', 'recibo', 'lead_id', '30000000-0000-0000-0000-000000000001'))$$, 'P0001', 'no se entrega sin revisar');
select public.advance_order(:'pedido', '{"status":"en-revision"}'), public.advance_order(:'pedido', '{"status":"listo-para-retirar"}') \g /dev/null
select t.denied($$select public.register_sale(jsonb_build_object('product_id', current_setting('t.unit'), 'price', 380, 'payment', 'usd', 'evidence', 'recibo'))$$, 'P0001', 'no se vende a otra persona');
select public.register_sale(jsonb_build_object('product_id', :'unidad', 'price', 380, 'payment', 'usd', 'evidence', 'recibo', 'lead_id', '30000000-0000-0000-0000-000000000001')) \g /dev/null
select t.ok((select status = 'entregado' and delivered_on = private.today() from public.orders where id = :'pedido'), 'la venta cierra el encargo');
select t.ok((select (m ->> 'salesRevenue')::numeric = 380 and (m ->> 'salesCost')::numeric = 300 from public.metrics(private.today(), private.today()) m), 'factura el total una sola vez, con el costo confirmado del pedido');
select t.ok((select f -> 'bySupplier' -> 0 ->> 'name' = 'PROV-A' and (f -> 'bySupplier' -> 0 ->> 'profit')::numeric = 80 and (f ->> 'orderSales')::int = 1 and (f ->> 'ownSales')::int = 0 from public.supply_flow(private.today(), private.today()) f), 'rentabilidad por proveedor y ventas por encargo');
select public.void_sale((select id from public.sales where product_id = :'unidad' and voided_at is null), 'error de carga') \g /dev/null
select t.ok((select status from public.orders where id = :'pedido') = 'en-revision', 'anular la venta reabre el encargo');
select public.advance_order(:'pedido', '{"status":"listo-para-retirar"}') \g /dev/null
select t.denied($$select public.advance_order(current_setting('t.order')::uuid, '{"status":"cancelado"}')$$, 'P0001', 'cancelar con seña exige anotar qué se acordó');
select public.advance_order(:'pedido', '{"status":"devolucion-pendiente","note":"se arrepintió"}') \g /dev/null
select t.ok((select origin from public.products where id = :'unidad') = 'propio' and pg_temp.capital() = current_setting('t.capital')::numeric + 300, 'si se cae después de recibido, la unidad pasa a stock propio');

-- Compra para stock
select public.acquire_offer((select id from public.supplier_offers where model_id = 'iphone-16'), 640, private.today()) as propia \gset
select t.ok((select origin = 'propio' and delivery = 'inmediata' and status = 'en-revision' and not published from public.products where id = :'propia') and pg_temp.capital() = current_setting('t.capital')::numeric + 940, 'recién comprada es stock propio: ahí suma capital');
select t.ok((select count(*) from public.supply_results() where model_id = 'iphone-13' and orders = 1) = 1, 'los resultados salen de hechos');
select public.erase_lead('30000000-0000-0000-0000-000000000001') \g /dev/null
select t.ok(not exists (select 1 from public.order_history where note is not null), 'eliminar los datos de un cliente limpia las notas de sus encargos');
reset role;
select t.ok(not exists (select 1 from private.outbox where payload::text ~* 'PROV-|cuenta|cost|arrepinti'), 'los avisos de encargos no llevan proveedor, costo ni notas');
