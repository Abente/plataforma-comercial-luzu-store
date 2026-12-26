#!/usr/bin/env bash
# Levanta un Postgres descartable con las migraciones aplicadas y corre un comando contra él.
# Uso: tests/db/with-db.sh [puerto] comando…   Exporta DATABASE_URL.
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT=$1; shift
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
BIN=${BIN:-$(dirname "$(command -v initdb)")}
DIR=$(mktemp -d)
AS=()
# Postgres se niega a correr como root.
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(runuser -u postgres --); fi
trap '"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
CHILD=
trap '[ -z "$CHILD" ] || kill "$CHILD" 2>/dev/null; exit 143' TERM INT
"${AS[@]}" "$BIN/initdb" -D "$DIR/data" -U postgres -A trust -E UTF8 --locale=C >/dev/null
"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -l "$DIR/log" -w -o "-k $DIR -p $PORT -c listen_addresses=127.0.0.1" start >/dev/null
# Como en Supabase, quien aplica las migraciones y se conecta no es superusuario.
export PSQL="$BIN/psql -X -q -v ON_ERROR_STOP=1"
$PSQL "postgres://postgres@127.0.0.1:$PORT/postgres" <tests/db/supabase-stub.sql
export DATABASE_URL="postgres://luzu_app@127.0.0.1:$PORT/postgres"
for f in supabase/migrations/*.sql; do $PSQL "$DATABASE_URL" --single-transaction <"$f"; done
"$@" &
CHILD=$!
wait "$CHILD"
