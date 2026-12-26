#!/usr/bin/env bash
# Levanta un Postgres descartable, aplica las migraciones y prueba permisos y reglas.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
BIN=${BIN:-$(dirname "$(command -v initdb)")}
DIR=$(mktemp -d)
AS=()
# Postgres se niega a correr como root.
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(runuser -u postgres --); fi
trap '"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${AS[@]}" "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -l "$DIR/log" -w -o "-k $DIR -c listen_addresses=''" start >/dev/null
run() { "$BIN/psql" -h "$DIR" -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
run <tests/db/supabase-stub.sql
for f in supabase/migrations/*.sql; do run --single-transaction <"$f"; done
run -t -A <tests/db/rls.test.sql 2>&1 | grep -E 'ok  |FALLA|ERROR' | sed 's/^NOTICE:  //' | tee "$DIR/out"
if grep -qE 'FALLA|ERROR' "$DIR/out"; then exit 1; fi
echo "$(grep -c '^ok' "$DIR/out") comprobaciones en verde"
