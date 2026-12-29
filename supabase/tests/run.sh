#!/bin/sh
# Runs the database tests against a local Supabase database (supabase db start). Usage: sh supabase/tests/run.sh
set -u
db="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
psql "$db" -q -v ON_ERROR_STOP=1 -f supabase/tests/seed.sql || exit 1
for f in flow exam_lock features reads scoring import package delete social growth single_session; do
  out=$(psql "$db" -v ON_ERROR_STOP=1 -f "supabase/tests/$f.sql" 2>&1)
  case "$out" in *"ERROR:  PASSED"*) echo "ok $f" ;; *) echo "FAIL $f: $out"; exit 1 ;; esac
done
out=$(psql "$db" -At -f supabase/tests/security.sql)
echo "$out"
if echo "$out" | grep -q '|f$'; then echo "FAIL security"; exit 1; fi
