#!/usr/bin/env bash
# Prueba permisos, reglas y contabilidad de la base.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [ -z "${DATABASE_URL:-}" ]; then exec tests/db/with-db.sh "${DB_PORT:-54391}" "$0"; fi
OUT=$(mktemp); trap 'rm -f "$OUT"' EXIT
for f in tests/db/rls.test.sql tests/db/operacion.test.sql tests/db/abastecimiento.test.sql; do $PSQL "$DATABASE_URL" -t -A <"$f" 2>&1 | grep -E 'ok  |FALLA|ERROR' | sed 's/^NOTICE:  //' | tee -a "$OUT" || true; done
if grep -qE 'FALLA|ERROR' "$OUT"; then exit 1; fi
echo "$(grep -c '^ok' "$OUT") comprobaciones en verde"
