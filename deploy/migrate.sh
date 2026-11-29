#!/usr/bin/env bash
# ==============================================================================
# Lembah Kopi FMIS - Incremental Database Migration Runner
# ==============================================================================
# Skrip ini membaca seluruh file *.up.sql di core-system/migrations, memeriksa
# tabel schema_migrations di container PostgreSQL, dan hanya mengeksekusi
# file migrasi yang belum pernah diaplikasikan.
#
# Penggunaan:
#   ./deploy/migrate.sh
# ==============================================================================

set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-lembah_kopi_prod_db}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-lembah_kopi_prod}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS_DIR="$(cd "$SCRIPT_DIR/../core-system/migrations" && pwd)"

echo "==> [Migration Runner] Menghubungi container database ($DB_CONTAINER)..."

# Pastikan container berjalan dan PostgreSQL siap
until docker exec "$DB_CONTAINER" pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do
  echo "    Menunggu PostgreSQL siap..."
  sleep 2
done

# Pastikan tabel tracking schema_migrations ada
docker exec -i "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<-EOSQL
  CREATE EXTENSION IF NOT EXISTS postgis;
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ DEFAULT NOW()
  );
EOSQL

echo "==> [Migration Runner] Memeriksa file migrasi di $MIGRATIONS_DIR..."

COUNT_APPLIED=0
COUNT_SKIPPED=0

for file in "$MIGRATIONS_DIR"/*.up.sql; do
  [ -e "$file" ] || continue
  filename="$(basename "$file")"

  # Cek apakah file sudah pernah dieksekusi
  IS_APPLIED=$(docker exec -i "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
    "SELECT 1 FROM schema_migrations WHERE version = '$filename';" || true)

  if [ "$IS_APPLIED" = "1" ]; then
    COUNT_SKIPPED=$((COUNT_SKIPPED + 1))
  else
    echo "  [APPLY] Menjalankan $filename..."
    # Eksekusi migrasi di dalam transaksi atomic
    docker exec -i "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<-EOSQL
      BEGIN;
      \i /docker-migrations/$filename
      INSERT INTO schema_migrations (version) VALUES ('$filename');
      COMMIT;
EOSQL
    echo "  [SUCCESS] Selesai $filename"
    COUNT_APPLIED=$((COUNT_APPLIED + 1))
  fi
done

echo "==> [Migration Runner] Ringkasan: $COUNT_APPLIED diaplikasikan, $COUNT_SKIPPED dilewati (sudah up-to-date)."

