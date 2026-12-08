# Checklist & Panduan Deployment VPS (Domain + HTTPS)

Panduan praktis langkah-demi-langkah untuk peluncuran `core-system` (Go API), `web-dashboard` (Next.js), `web-compro` (Next.js Community Profile), dan MinIO Object Storage di VPS Ubuntu/Debian.

---

## 📋 1. Persiapan DNS Record (Registrar / Cloudflare)

Arahkan DNS Record tipe **A** ke IP publik VPS Anda:

| Type | Name / Subdomain | Target / Value | Keterangan |
| :--- | :--- | :--- | :--- |
| **A** | `api` (atau `api.kopilembahglempang.com`) | `IP_VPS_ANDA` | Backend Go API Core-System |
| **A** | `admin` (atau `admin.kopilembahglempang.com`) | `IP_VPS_ANDA` | Web Dashboard Admin (Next.js) |
| **A** | `@` (atau `kopilembahglempang.com`) | `IP_VPS_ANDA` | Web Community Profile (Next.js) |
| **A** | `www` (atau `www.kopilembahglempang.com`) | `IP_VPS_ANDA` | Web Community Profile Alias |
| **A** | `cdn` (atau `cdn.kopilembahglempang.com`) | `IP_VPS_ANDA` | Object Storage MinIO (Foto CMS) |

> [!NOTE]
> Jika menggunakan Cloudflare, pada tahap inisiasi SSL pertama kali disarankan set **SSL/TLS encryption mode** ke **Full** (atau DNS Only / Grey Cloud saat verifikasi ACME).

---

## 🛠️ 2. Persiapan Server VPS

1. **Update package dan pasang Docker + Docker Compose plugin**:
   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y curl git ufw
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER
   # Logout dan login kembali agar izin docker group aktif
   ```
2. **Konfigurasi Firewall (UFW)**:
   ```bash
   sudo ufw default deny incoming
   sudo ufw default allow outgoing
   sudo ufw allow 22/tcp    # SSH
   sudo ufw allow 80/tcp    # HTTP Let's Encrypt challenge & redirect
   sudo ufw allow 443/tcp   # HTTPS
   sudo ufw enable
   ```

---

## 📁 3. Clone Repository & Konfigurasi Lingkungan Produksi

1. Clone repo di VPS:
   ```bash
   git clone <REPO_URL> /opt/lembah-kopi
   cd /opt/lembah-kopi
   ```
2. Salin template `.env.production.example` menjadi `.env.production`:
   ```bash
   cp .env.production.example .env.production
   ```
3. Edit `.env.production`:
   - Ganti semua nilai `CHANGE_ME_...`. Untuk password, pakai hex acak (aman di dalam URL):
     ```bash
     openssl rand -hex 24
     ```
   - `POSTGRES_PASSWORD` dan password di dalam `DATABASE_URL` harus **sama persis**. Biarkan `POSTGRES_USER=postgres` dan `POSTGRES_DB=lembah_kopi_prod` (dipakai `deploy/migrate.sh`).
   - Generate string acak untuk `JWT_SECRET`:
     ```bash
     openssl rand -hex 32
     ```
   - Isi `MINIO_ROOT_USER` dan `MINIO_ROOT_PASSWORD`, lalu isi `MINIO_ACCESS_KEY` dan `MINIO_SECRET_KEY` dengan nilai yang **sama persis** (server MinIO hanya punya satu akun; kalau beda, unggah foto gagal).
   - `APP_ENV` dan `SKIP_TEST_SEEDS` tidak perlu diisi; sudah diatur di `docker-compose.prod.yml`.
   - Pastikan `CORS_ALLOWED_ORIGINS` mencantumkan seluruh domain frontend HTTPS Anda (`https://admin.kopilembahglempang.com,https://kopilembahglempang.com,https://www.kopilembahglempang.com`).
   - Pastikan `MINIO_PUBLIC_URL` bernilai `https://cdn.kopilembahglempang.com`.
   - Isi `ACME_EMAIL` dengan email tim yang benar-benar dibaca (kontak Let's Encrypt). Nilainya dibaca `deploy/Caddyfile` lewat `docker-compose.prod.yml`; kalau kosong, Caddy menolak start. Untuk server yang sudah berjalan, tambahkan variabel ini ke `.env.production` **sebelum** deploy berikutnya.

4. Sesuaikan domain pada [`deploy/Caddyfile`](file:///home/rendhi/workspaces/pengmas/lembah-kopi/deploy/Caddyfile) jika domain Anda berbeda dengan `kopilembahglempang.com`.

---

## 🚀 4. Menjalankan Seluruh Stack Aplikasi

`docker-compose.prod.yml` sudah dilengkapi dengan container reverse proxy **Caddy** otomatis (Let's Encrypt SSL, HTTP/2 & HTTP/3).

Jalankan perintah berikut:
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Container yang akan berjalan:
- `lembah_kopi_prod_db`: PostgreSQL 16 + PostGIS
- `lembah_kopi_prod_minio`: MinIO Object Storage
- `lembah_kopi_prod_api`: Core-System Go API
- `lembah_kopi_prod_dashboard`: Web Dashboard FMIS & CMS (port internal 3000)
- `lembah_kopi_prod_compro`: Web Community Profile Publik (port internal 3001)
- `lembah_kopi_prod_caddy`: Caddy Reverse Proxy & Auto-SSL (port 80 & 443)

*(Opsional: Jika Anda memilih menjalankan Nginx atau Caddy langsung di host OS, port internal telah dibind secara aman ke `127.0.0.1:8080`, `127.0.0.1:3000`, `127.0.0.1:3001`, dan `127.0.0.1:9000`).*

---

### Migrasi database pada server yang sudah berjalan

Skrip `docker/init-db.sh` hanya berjalan saat volume database **masih kosong** (deploy pertama). Untuk database yang sudah berjalan, jalankan migrator incremental dari direktori root repositori:

```bash
./deploy/migrate.sh
```

Migrator mencatat setiap migrasi yang berhasil. Untuk database lama yang belum memiliki tabel riwayat migrasi, migrator mengenali skema lengkap `000001`–`000006` dan mencatatnya sebelum menjalankan migrasi baru. Jika menemukan skema lama yang tidak lengkap, migrator berhenti tanpa menjalankan migrasi agar status database dapat diperiksa terlebih dahulu. Migrasi harus selesai **sebelum** membangun ulang container `core-system`. **Jangan** memakai `down -v` atau `make db-reset`: keduanya menghapus seluruh data.

Artikel contoh dari `go run ./cmd/seed-cms-demo` hanya terisi di database tempat perintah itu dijalankan; database produksi tidak otomatis berisi artikel.

### Pembersih foto yatim

API membersihkan foto di MinIO yang diunggah tetapi tidak pernah dipakai konten mana pun (foto hero, produk, galeri, header dan gambar artikel). Pembersih berjalan sekali sehari (pertama kali 10 menit setelah API menyala) dan hanya menghapus foto yang **tidak dirujuk** konten mana pun **dan** sudah lebih tua dari **7 hari**. Ia membatalkan diri tanpa menghapus apa pun bila hasilnya janggal (tidak ada rujukan sama sekali, atau lebih dari separuh foto tampak yatim). Matikan dengan `CMS_ORPHAN_CLEANUP=off` pada environment container `core-system`. Untuk melihat apa yang akan dibersihkan tanpa menghapus (dry-run) atau menjalankannya manual: `go run ./cmd/cms-orphans` (tambahkan `-hapus` untuk benar-benar menghapus). Hasil tiap pemindaian tercatat di log API.

---

## 👤 5. Inisiasi Akun Super Admin Produksi

Karena mode produksi (`APP_ENV=production` / `SKIP_TEST_SEEDS=true`) melewati akun seed bawaan, buat akun Super Admin pertama Anda menggunakan CLI bawaan yang aman:

```bash
docker compose -f docker-compose.prod.yml exec core-system /app/seed-admin \
  -email admin@kopilembahglempang.com \
  -username superadmin \
  -password "PasswordKuatMinimal8Karakter123!" \
  -name "Super Admin Lembah Kopi"
```

Atau jika dijalankan dari root repository:
```bash
ADMIN_PASSWORD="PasswordKuatMinimal8Karakter123!" make seed-prod-admin
```

Akun Super Admin ini dapat langsung digunakan untuk login di `https://admin.kopilembahglempang.com`.

---

## ✅ 6. Checklist Verifikasi Pasca-Deployment

Periksa endpoint-endpoint berikut via curl dari terminal lokal Anda:

1. **Liveness & Readiness**:
   ```bash
   curl -i https://api.kopilembahglempang.com/healthz
   # Respon yang diharapkan: HTTP 200 {"status":"UP", ...}

   curl -i https://api.kopilembahglempang.com/readyz
   # Respon yang diharapkan: HTTP 200 {"status":"UP","checks":{"database":"UP"}}
   ```

2. **Security Headers**:
   ```bash
   curl -I https://api.kopilembahglempang.com/healthz
   # Periksa header keamanan:
   # X-Content-Type-Options: nosniff
   # X-Frame-Options: DENY
   # Strict-Transport-Security: max-age=...
   ```

3. **CORS Preflight Test**:
   ```bash
   curl -i -X OPTIONS https://api.kopilembahglempang.com/api/v1/auth/login \
     -H "Origin: https://admin.kopilembahglempang.com" \
     -H "Access-Control-Request-Method: POST"
   # Respon yang diharapkan: HTTP 200 dengan header Access-Control-Allow-Origin
   ```

4. **Rate Limiting Test**:
   Lakukan request login bertubi-tubi (15 kali). Request ke-11 ke atas harus menghasilkan HTTP 429 Too Many Requests dengan header `Retry-After`.

5. **Akses Dashboard & Community Profile**:
   - Buka `https://kopilembahglempang.com` untuk memverifikasi profil komunitas publik dengan font Plus Jakarta Sans dan tombol WhatsApp terintegrasi.
   - Buka `https://admin.kopilembahglempang.com` dan login menggunakan kredensial Super Admin yang baru dibuat.
   - Uji upload foto CMS dan fitur "Pilih Foto atau Buka Kamera" di browser smartphone Anda.
