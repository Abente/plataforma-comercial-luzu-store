#!/usr/bin/env bash
# Servidor de pruebas del panel: base descartable, un admin y un vendedor. Datos y claves solo de prueba.
set -euo pipefail
LUZU_ADMIN_PASSWORD=prueba-admin-123 node tools/create-admin.ts admin@prueba.test "Admin Prueba"
HASH=$(node -e 'import("./src/services/password.ts").then(async (m) => console.log(await m.hashPassword("prueba-venta-123")))')
$PSQL "$DATABASE_URL" <<SQL
with p as (insert into public.profiles (display_name, role) values ('Vendedor Prueba', 'vendedor') returning id)
insert into private.credentials (user_id, email, password_hash) select id, 'venta@prueba.test', '$HASH' from p;
insert into public.availability (weekday, starts, ends) select d, '10:00', '18:00' from generate_series(0, 6) d;
update public.business_settings set booking_enabled = true, address = 'Calle de Prueba 123', whatsapp = null;
SQL
npx next build
exec npx next start -p "$1"
