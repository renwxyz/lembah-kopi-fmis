#!/bin/bash
set -e

echo "==> [Lembah Kopi] Menyiapkan database, PostGIS, dan tabel tracking migrasi..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS postgis;
    CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ DEFAULT NOW()
    );
EOSQL

echo "==> [Lembah Kopi] Menjalankan migrasi schema awal..."

MIGRATIONS=(
  "000001_init_lembah_kopi_schema.up.sql"
  "000003_add_agronomy_monitoring_history.up.sql"
  "000004_extend_harvest_batch_traceability.up.sql"
  "000005_add_audit_log.up.sql"
  "000006_add_cms.up.sql"
)

for mig in "${MIGRATIONS[@]}"; do
  if [ -f "/docker-migrations/$mig" ]; then
    echo "  -> Menjalankan $mig..."
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "/docker-migrations/$mig"
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -c "INSERT INTO schema_migrations (version) VALUES ('$mig') ON CONFLICT (version) DO NOTHING;"
  fi
done

if [ "$APP_ENV" != "production" ] && [ "$SKIP_TEST_SEEDS" != "true" ]; then
  echo "==> [Lembah Kopi] Menjalankan initial seed data (non-production)..."
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -f /docker-migrations/000002_seed_initial_data.sql
else
  echo "==> [Lembah Kopi] Melewati initial seed data testing untuk lingkungan production."
fi

echo "==> [Lembah Kopi] Migrasi dan seed data selesai successfully!"
