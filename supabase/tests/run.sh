#!/bin/sh
# Uso (base de datos vacía y desechable): DATABASE_URL=postgres://... sh supabase/tests/run.sh
set -e
cd "$(dirname "$0")/.."
for f in tests/stubs.sql migrations/*.sql tests/pedidos_test.sql; do psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
