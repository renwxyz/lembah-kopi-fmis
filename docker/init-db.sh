#!/bin/bash
set -e

echo "==> [Lembah Kopi] Menyiapkan database dan PostGIS..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS postgis;
EOSQL

echo "==> [Lembah Kopi] Menjalankan migrasi schema awal..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -f /docker-migrations/000001_init_lembah_kopi_schema.up.sql

# Seed ditulis untuk schema 000001, jadi harus dijalankan sebelum 000003+
# (sama dengan urutan `make db-seed`).
if [ "$APP_ENV" != "production" ] && [ "$SKIP_TEST_SEEDS" != "true" ]; then
  echo "==> [Lembah Kopi] Menjalankan initial seed data (non-production)..."
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -f /docker-migrations/000002_seed_initial_data.sql
else
  echo "==> [Lembah Kopi] Melewati initial seed data testing untuk lingkungan production."
fi

echo "==> [Lembah Kopi] Menjalankan migrasi schema lanjutan..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -f /docker-migrations/000003_add_agronomy_monitoring_history.up.sql \
  -f /docker-migrations/000004_extend_harvest_batch_traceability.up.sql \
  -f /docker-migrations/000005_add_audit_log.up.sql \
  -f /docker-migrations/000006_add_cms.up.sql \
  -f /docker-migrations/000007_add_titik_patokan.up.sql \
  -f /docker-migrations/000008_add_patokan_osm.up.sql \
  -f /docker-migrations/000009_add_artikel.up.sql \
  -f /docker-migrations/000010_artikel_slug_dikunci.up.sql

echo "==> [Lembah Kopi] Migrasi dan seed data selesai successfully!"
