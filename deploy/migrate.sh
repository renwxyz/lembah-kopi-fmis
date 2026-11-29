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

# Pastikan tabel tracking schema_migrations ada.
docker exec -i "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<-EOSQL
  CREATE EXTENSION IF NOT EXISTS postgis;
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ DEFAULT NOW()
  );
EOSQL

APPLIED_COUNT=$(docker exec "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
  "SELECT COUNT(*) FROM schema_migrations;" | tr -d '[:space:]')

if [ "$APPLIED_COUNT" = "0" ]; then
  echo "==> [Migration Runner] Memeriksa apakah database memakai schema lama..."
  LEGACY_STATE=$(docker exec "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT CASE
      WHEN to_regtype('public.enum_varietas') IS NULL
        AND to_regclass('public.pengguna_admin') IS NULL THEN 'empty'
      WHEN to_regtype('public.enum_varietas') IS NOT NULL
        AND to_regclass('public.pengguna_admin') IS NOT NULL
        AND to_regtype('public.enum_tahap_pemantauan') IS NOT NULL
        AND to_regclass('public.riwayat_penanganan_hama_penyakit') IS NOT NULL
        AND to_regclass('public.katalog_metode_pascaproses') IS NOT NULL
        AND to_regclass('public.riwayat_tahap_batch') IS NOT NULL
        AND to_regclass('public.log_audit') IS NOT NULL
        AND to_regclass('public.cms_pengaturan_situs') IS NOT NULL THEN 'legacy'
      ELSE 'partial'
    END;
  " | tr -d '[:space:]')

  case "$LEGACY_STATE" in
    legacy)
      echo "==> [Migration Runner] Schema lama 000001-000006 terdeteksi; mencatat migrasi yang sudah ada."
      docker exec -i "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<-EOSQL
        INSERT INTO schema_migrations (version) VALUES
          ('000001_init_lembah_kopi_schema.up.sql'),
          ('000003_add_agronomy_monitoring_history.up.sql'),
          ('000004_extend_harvest_batch_traceability.up.sql'),
          ('000005_add_audit_log.up.sql'),
          ('000006_add_cms.up.sql')
        ON CONFLICT (version) DO NOTHING;
EOSQL
      ;;
    partial)
      echo "ERROR: Database berisi schema lama yang tidak lengkap dan belum memiliki riwayat migrasi." >&2
      echo "Periksa status schema secara manual; tidak ada migrasi yang dijalankan." >&2
      exit 1
      ;;
    empty)
      echo "==> [Migration Runner] Database kosong; migrasi awal akan dijalankan."
      ;;
    *)
      echo "ERROR: Gagal menentukan status schema database: '$LEGACY_STATE'." >&2
      exit 1
      ;;
  esac
fi

echo "==> [Migration Runner] Memeriksa file migrasi di $MIGRATIONS_DIR..."

COUNT_APPLIED=0
COUNT_SKIPPED=0

for file in "$MIGRATIONS_DIR"/*.up.sql; do
  [ -e "$file" ] || continue
  filename="$(basename "$file")"

  # Cek apakah file sudah pernah dieksekusi
  IS_APPLIED=$(docker exec "$DB_CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
    "SELECT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '$filename');")

  if [ "$IS_APPLIED" = "t" ]; then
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

