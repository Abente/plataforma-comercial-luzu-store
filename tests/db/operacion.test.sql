\set ON_ERROR_STOP on
set client_min_messages = notice;
-- Corre después de rls.test.sql: reutiliza los usuarios y las funciones t.*
delete from private.request_origins;
insert into public.products (id, sku, slug, origin, model_id, storage_gb, color, condition, battery_pct, price_usd, status, published) values
  ('20000000-0000-0000-0000-000000000001', 'V1', 'v-1', 'propio', 'iphone-15', 128, 'x', 'usado', 90, 1000, 'disponible', true),
  ('20000000-0000-0000-0000-000000000002', 'V2', 'v-2', 'proveedor', 'iphone-16', 128, 'x', 'nuevo', null, 900, 'disponible', true),
  ('20000000-0000-0000-0000-000000000003', 'V3', 'v-3', 'propio', 'iphone-14', 128, 'x', 'usado', 88, 500, 'disponible', true);
insert into public.product_internal (product_id, cost_usd, acquired_on) values
  ('20000000-0000-0000-0000-000000000001', 600, private.today() - 10), ('20000000-0000-0000-0000-000000000002', 800, null);
insert into public.leads (id, name, source) values ('30000000-0000-0000-0000-000000000001', 'Eva', 'test');
delete from public.product_internal where product_id = '10000000-0000-0000-0000-000000000001';

set role luzu_equipo;
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000a', false) \g /dev/null
insert into public.unit_costs (product_id, kind, amount_usd) values ('20000000-0000-0000-0000-000000000001', 'reparacion', 50);
select t.ok((public.metrics(private.today(), private.today()) ->> 'capital')::numeric = 650, 'capital = costo + gastos de la unidad, sin contar proveedores');
select t.ok((public.metrics(private.today() - 5, private.today() - 1) ->> 'capital')::numeric = 600, 'el capital de un período pasado no incluye gastos posteriores');
select t.ok((public.metrics(private.today(), private.today()) ->> 'stockDays')::numeric = 10, 'la antigüedad cuenta desde la compra');

-- Vendedor
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000b', false) \g /dev/null
select t.denied('select public.metrics(current_date, current_date)', '42501', 'vendedor no ve rentabilidad');
select t.ok((select count(*) from public.unit_costs) + (select count(*) from public.expenses) + (select count(*) from public.sale_internal) = 0, 'vendedor no ve costos ni gastos');
select t.ok((select count(*) from public.trade_values) = 0, 'vendedor no ve las tablas de canje');
select t.denied($$insert into public.expenses (category, amount_usd) values ('x', 1)$$, '42501', 'vendedor no carga gastos');
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000001","price":900,"payment":"usd","evidence":"recibo 1"}')$$, 'P0001', 'vendedor no vende con descuento sin autorización');
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000001","price":1000,"trade_usd":300,"trade_model":"iphone-13","trade_storage":128,"trade_color":"x","payment":"usd","evidence":"recibo 1","lead_id":"30000000-0000-0000-0000-000000000001"}')$$, 'P0001', 'vendedor no toma un canje sin cotización definitiva');
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000003","price":500,"payment":"usd","evidence":"recibo"}')$$, 'P0001', 'no se vende una unidad sin costo cargado');
select t.denied($$update public.leads set status = 'venta-confirmada' where id = '30000000-0000-0000-0000-000000000001'$$, 'P0001', 'nadie declara una venta sin comprobante');
select t.denied($$select public.create_user('x','x@x.co','admin','h')$$, '42501', 'vendedor no crea usuarios');
select t.denied('select * from private.sessions', '42501', 'vendedor no lee sesiones');

-- Admin: venta de 1000 con canje de 300 y 20 de gastos
select set_config('luzu.user_id', '00000000-0000-0000-0000-00000000000a', false) \g /dev/null
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000001","price":1000,"payment":"usd","evidence":" "}')$$, '23514', 'sin comprobante no hay venta');
select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000001","price":1000,"fees":20,"trade_usd":300,"trade_model":"iphone-13","trade_storage":128,"trade_color":"azul","trade_battery":85,"payment":"mixto","evidence":"recibo 1","lead_id":"30000000-0000-0000-0000-000000000001"}') \g /dev/null
select t.ok((select status from public.leads where id = '30000000-0000-0000-0000-000000000001') = 'venta-confirmada', 'registrar la venta confirma al cliente');
select t.ok((select (m ->> 'salesRevenue')::numeric = 1000 and (m ->> 'tradeInValue')::numeric = 300 and (m ->> 'salesCost')::numeric = 650
  and (m ->> 'units')::int = 1 and (m ->> 'capital')::numeric = 300 from public.metrics(private.today(), private.today()) m), 'la permuta entra al stock por su valor y no suma facturación');
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000001","price":1000,"payment":"usd","evidence":"otra vez"}')$$, 'P0001', 'una unidad no se vende dos veces');
select t.denied($$select public.set_product_status('20000000-0000-0000-0000-000000000001','disponible')$$, 'P0001', 'lo vendido no vuelve al stock sin anular la venta');
-- Se vende la unidad recibida: 380 con costo 300 -> la ganancia total es 350 + 80
select public.register_sale(jsonb_build_object('product_id', (select id from public.products where origin = 'permuta' and deleted_at is null), 'price', 380, 'payment', 'usd', 'evidence', 'recibo 2')) \g /dev/null
select t.ok((select (m ->> 'salesRevenue')::numeric - (m ->> 'salesCost')::numeric = 430 and (m ->> 'capital')::numeric = 0
  from public.metrics(private.today(), private.today()) m), 'la ganancia del canje se cuenta una sola vez');
select t.denied($$select public.void_sale((select id from public.sales where trade_in_usd = 300), 'x')$$, 'P0001', 'no se anula una venta si el canje ya se revendió');
select public.void_sale((select id from public.sales where price_usd = 380), 'error de carga');
select public.void_sale((select id from public.sales where trade_in_usd = 300), 'error de carga');
select t.ok((select (m ->> 'salesRevenue')::numeric = 0 and (m ->> 'capital')::numeric = 650 from public.metrics(private.today(), private.today()) m), 'anular devuelve la contabilidad a su estado anterior');
select t.ok((select status from public.leads where id = '30000000-0000-0000-0000-000000000001') = 'en-asesoramiento', 'anular quita la venta confirmada');
select t.denied($$select public.register_sale('{"product_id":"20000000-0000-0000-0000-000000000002","price":900,"payment":"usd","evidence":"recibo 3"}')$$, 'P0001', 'una oferta de proveedor no se vende como si fuera una unidad propia');
select t.denied($$update public.profiles set active = false where id = '00000000-0000-0000-0000-00000000000a'$$, 'P0001', 'no se puede quedar sin administradores');

-- Eliminación de datos personales
insert into public.interactions (lead_id, kind, body) select lead_id, 'nota', 'vive en X' from public.requests where reference = 'S-AAAAAA';
select public.erase_lead((select lead_id from public.requests where reference = 'S-AAAAAA')) \g /dev/null
select t.ok(not exists (select 1 from public.leads where name = 'Leo' or phone like '%1234') and (select count(*) from public.interactions) = 0, 'eliminar los datos de un cliente borra nombre, teléfono y notas');

-- Agenda
insert into public.availability (weekday, starts, ends) select n, '10:00', '12:00' from generate_series(0, 6) n;
select t.ok((select count(*) from public.free_slots()) = 0, 'sin habilitar la agenda no se ofrecen turnos');
update public.business_settings set booking_enabled = true, notice_hours = 0, address = 'Calle Falsa 123';
insert into public.blocked_days values (private.today() + 2, 'feriado');
reset role;
set role luzu_publico;
select t.ok((select count(*) from public.free_slots() where (starts at time zone 'America/Argentina/Buenos_Aires')::date = (now() at time zone 'America/Argentina/Buenos_Aires')::date + 1) = 4, 'dos horas en turnos de 30 minutos dan 4');
select t.ok(not exists (select 1 from public.free_slots() where (starts at time zone 'America/Argentina/Buenos_Aires')::date = (now() at time zone 'America/Argentina/Buenos_Aires')::date + 2), 'un día bloqueado no ofrece turnos');
select set_config('t.slot', (select min(starts)::text from public.free_slots() where starts > now() + interval '20 hours'), false) as slot \gset
select public.book_appointment('Gus', '+54 9 11 5555-1234', 'compra', current_setting('t.slot')::timestamptz, 'V3', 'web-agenda', null, 'agenda-0123456789') as token \gset
select set_config('t.token', :'token', false) \g /dev/null
select t.denied($$select public.book_appointment('Iva', '1144445555', 'compra', current_setting('t.slot')::timestamptz, null, 'web', null, 'otra-0123456789ab')$$, '23P01', 'dos personas no toman el mismo horario');
select t.ok((select x ->> 'status' = 'pendiente' and x ->> 'address' = 'Calle Falsa 123' from public.appointment_by_token(current_setting('t.token')) x), 'un turno pendiente ya muestra la dirección');
select t.ok((select address = 'Calle Falsa 123' and whatsapp = '5491130977922' from public.business_settings), 'el público lee la dirección y el WhatsApp');
select t.denied('select trade_battery_min from public.business_settings', '42501', 'el público no lee las reglas de canje');
select t.denied('select token from public.appointments', '42501', 'el público no lista turnos');
reset role;
select t.ok((select count(*) from public.leads where private.phone_key(phone) = '1155551234') = 1, 'el mismo teléfono no duplica al cliente');
select t.ok((select status from public.products where sku = 'V3') = 'disponible', 'un turno no reserva el equipo');
select t.denied($$insert into public.appointments (reference, lead_id, reason, during) select 'T-X', lead_id, 'compra', tstzrange(lower(during) + interval '10 min', upper(during) + interval '10 min') from public.appointments$$, '23P01', 'tampoco se superponen turnos cargados a mano');
set role luzu_equipo;
update public.appointments set status = 'confirmado';
reset role; set role luzu_publico;
select t.ok((select x ->> 'address' = 'Calle Falsa 123' from public.appointment_by_token(current_setting('t.token')) x), 'confirmado, sí la muestra');
select t.ok(public.cancel_appointment(current_setting('t.token')), 'el cliente cancela con su enlace');
select t.ok(exists (select 1 from public.free_slots() where starts = current_setting('t.slot')::timestamptz), 'el horario cancelado vuelve a estar libre');
select t.ok(public.quote_inputs('iphone-13', 128) is null, 'sin aprobar las tablas no hay datos para cotizar');
reset role;

-- Canje y reparaciones
set role luzu_equipo;
update public.business_settings set auto_quote = true;
insert into public.trade_values (model_id, storage_gb, value_usd, valid_until) values ('iphone-13', 128, 200, private.today()), ('iphone-13', 256, 250, private.today() - 1);
insert into public.trade_deductions (concept, model_id, amount_usd, valid_until) values ('pantalla', null, 50, private.today()), ('pantalla', 'iphone-13', 70, private.today());
reset role; set role luzu_publico;
select t.ok((select q ->> 'value' = '200.00' and q -> 'deductions' ->> 'pantalla' = '70.00' from public.quote_inputs('iphone-13', 128) q), 'el importe por modelo le gana al general');
select t.ok(public.quote_inputs('iphone-13', 256) ->> 'value' is null, 'un valor vencido no se usa');
reset role; set role luzu_equipo;
select t.denied($$insert into public.repair_prices (service, model_id, price_usd, valid_until) values ('bateria', 'iphone-13', 1, current_date)$$, '23514', 'el precio de batería tiene que aclarar con o sin flex');
insert into public.repair_orders (id, lead_id, model_id, service, fault) values ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'iphone-13', 'bateria', 'se apaga');
select t.denied($$update public.repair_orders set status = 'en-reparacion'$$, '23514', 'no se repara sin presupuesto aprobado');
select t.denied($$update public.repair_orders set price_usd = 60, approved_on = private.today(), status = 'en-reparacion'$$, '23514', 'una batería no pasa a reparación sin elegir variante');
update public.repair_orders set price_usd = 60, approved_on = private.today(), variant = 'con-flex', status = 'en-reparacion';
insert into public.repair_internal values ('40000000-0000-0000-0000-000000000001', 25);
update public.repair_orders set status = 'entregado', delivered_on = private.today();
select t.ok((select (m ->> 'repairs')::int = 1 and (m ->> 'repairRevenue')::numeric = 60 and (m ->> 'repairCost')::numeric = 25 from public.metrics(private.today(), private.today()) m), 'la reparación entregada suma ingreso y costo');
select set_config('t.repair', (select token from public.repair_orders), false) \g /dev/null
reset role; set role luzu_publico;
select t.ok((select jsonb_array_length(x -> 'history') = 3 and not x ? 'cost_usd' and not x ? 'internal_note' from public.repair_by_token(current_setting('t.repair')) x), 'el cliente ve el historial, sin costos ni notas internas');
select t.ok(public.repair_by_token('cualquiera') is null, 'un enlace inventado no muestra nada');
reset role;

-- Integraciones
select t.ok(not exists (select 1 from private.outbox where payload::text ~* 'eva|gus|55551234|44445555|recibo|falsa|apaga'), 'la bandeja de salida no lleva datos personales');
select t.ok((select bool_and(payload ->> 'notify' = 'false') from private.outbox where type like 'reparacion%'), 'sin consentimiento no se avisa al cliente');
insert into public.consents (lead_id, kind, evidence) values ('30000000-0000-0000-0000-000000000001', 'seguimiento', 'chat');
insert into public.repair_orders (lead_id, model_id, service, fault) values ('30000000-0000-0000-0000-000000000001', 'iphone-13', 'otra', 'y');
select t.ok((select payload ->> 'notify' = 'true' from private.outbox order by id desc limit 1), 'con consentimiento sí se habilita');
insert into public.consents (lead_id, kind, evidence) values ('30000000-0000-0000-0000-000000000001', 'baja', 'chat');
insert into public.repair_orders (lead_id, model_id, service, fault) values ('30000000-0000-0000-0000-000000000001', 'iphone-13', 'otra', 'z');
select t.ok((select payload ->> 'notify' = 'false' from private.outbox order by id desc limit 1), 'la baja corta los avisos');
set role luzu_acceso;
select t.ok((select count(*) from private.outbox_take(3)) = 3 and (select count(*) from private.outbox_take(1000)) > 0 and (select count(*) from private.outbox_take(1000)) = 0, 'cada evento se entrega a un solo proceso');
select t.ok(private.conversation_started('5491155551234'), 'un mensaje entrante marca conversación iniciada');
select t.denied('select * from public.leads', '42501', 'el rol de integraciones no lee clientes');
reset role;
