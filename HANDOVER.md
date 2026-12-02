# Lembah Kopi FMIS — Developer Handover & Setup Guide

Dokumen ini ditujukan untuk rekan pengembang yang akan melanjutkan atau menjalankan proyek **Lembah Kopi Farm Management Information System (FMIS)** di lingkungan lokal (*development*).

---

## 1. Ikhtisar Arsitektur

Repository ini berbentuk **monorepo** yang terdiri dari sub-proyek berikut (`web-compro` masih direncanakan):

```
lembah-kopi/
├── core-system/          # Backend REST API tunggal (Go 1.24 + Chi Router + PostGIS)
│   ├── cmd/api/          # Composition root & HTTP server entrypoint
│   ├── internal/         # Clean Architecture (domain, service, repository, delivery, infrastructure)
│   ├── migrations/       # SQL Migration & Seeding files
│   └── docs/             # Dokumentasi API (OpenAPI 3.0 / Swagger)
├── web-dashboard/        # Frontend Dashboard FMIS + Panel Manajemen CMS di sidebar (Port 3000)
│   ├── src/app/          # Next.js App Router & API Route Handlers (Proxy)
│   ├── src/components/   # Reusable UI & Feature components (GIS Map, Modal, Layout)
│   ├── src/features/     # Feature-based logic, API clients, & TanStack Query hooks
│   └── src/lib/          # Shared utilities (session cookie, backend client, formatting)
├── web-compro/           # Frontend Community Profile Publik One-Page (Port 3001)
│   ├── src/app/          # Next.js App Router (Landing Page ISR)
│   └── src/components/   # Section Hero, About, Katalog Kopi, Media, Agenda, Galeri, Footer
├── docker/               # Script inisialisasi & container helper
├── docker-compose.yml    # Root Docker Compose (PostGIS + MinIO + Fullstack services)
├── Makefile              # Shortcut perintah developer
└── HANDOVER.md           # Panduan ini
```

---

## 2. Prasyarat Sistem (*Prerequisites*)

Pastikan perangkat lokal Anda telah terpasang:
* **Docker & Docker Compose** (v2.20+)
* **Go** (v1.24 atau lebih baru)
* **Node.js** (v20+ LTS) & **npm** (v10+)
* **Make** *(opsional tapi sangat disarankan untuk automasi command)*

---

## 3. Quickstart (Cara Cepat Menjalankan)

### **Opsi A: Mode Hybrid (Sangat Disarankan untuk Development)**
*Database berjalan di Docker, backend dan frontend dijalankan secara native di host untuk mendapatkan hot reload instan.*

#### **Langkah 1: Setup Environment**
Salin template environment untuk Docker Compose (database dan MinIO), backend, dan frontend:
```bash
# Docker Compose environment (password database, JWT secret, kunci MinIO)
cp .env.example .env

# Backend environment
cp core-system/.env.example core-system/.env

# Frontend environment
cp web-dashboard/.env.example web-dashboard/.env.local
```
> **Penting:** `.env` di root dan `core-system/.env` harus selaras. Password di `DATABASE_URL` (backend) harus sama dengan `POSTGRES_PASSWORD` (root), dan `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` (backend) harus sama dengan `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` (root). Nilai bawaan di kedua template sengaja dibuat cocok satu sama lain, tetapi tetap hanya contoh: ganti dengan nilai acak milik Anda (`openssl rand -hex 24`; `JWT_SECRET` minimal 32 karakter, `openssl rand -hex 32`). File `.env` tidak boleh di-commit.

#### **Langkah 2: Jalankan Database PostgreSQL + PostGIS**
Gunakan Make:
```bash
make db
```
*Atau langsung via Docker:*
```bash
docker compose up -d postgres
```
> **Catatan:** Saat kontainer database dibuat pertama kali, skrip `docker/init-db.sh` akan **otomatis mengeksekusi semua migrasi schema dan initial seed data**. Anda tidak perlu menjalankan migrasi manual.

#### **Langkah 3: Jalankan Backend Core System**
Buka terminal baru:
```bash
make run-backend
```
*Atau secara manual:*
```bash
cd core-system
export $(cat .env | grep -v '^#' | xargs)
go run ./cmd/api
```
Backend akan aktif di: `http://localhost:8080` (Cek status: `http://localhost:8080/healthz`).

#### **Langkah 4: Jalankan Web Dashboard & Community Profile**
Buka terminal baru:
```bash
# Jalankan Dashboard FMIS & CMS (port 3000)
make run-frontend
```

Buka terminal lainnya jika ingin menyalakan situs publik:
```bash
# Jalankan Community Profile (port 3001)
make run-compro
```
Dashboard akan aktif di: `http://localhost:3000`.
Situs publik akan aktif di: `http://localhost:3001`.

---

### **Opsi B: Mode Full Container (All-in-One Docker)**
*Jika Anda ingin menyalakan seluruh stack (Database, Backend, Frontend) sekaligus tanpa perlu setup Go/Node di host:*

```bash
docker compose up --build -d
```
> Butuh file `.env` di root (salin dari `.env.example`); tanpa itu compose berhenti dengan pesan `required variable ... is missing`.

Semua service akan otomatis saling terhubung:
* **Frontend**: `http://localhost:3000`
* **Backend API**: `http://localhost:8080`
* **Database**: `localhost:5432`

Untuk menghentikan:
```bash
docker compose down
```

---

## 4. Kredensial Akun Pengujian Lokal

Database sudah terisi data awal (*seed data*) untuk pengujian login:

| Role | Username | Password |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin` | `AdminLembahKopi2026!` |
| **Admin Kelompok Tani** | `admin_glodogan` | `AdminLembahKopi2026!` |

> Password di atas di-hash dengan bcrypt (`$2a$10$...`) dan hanya diperuntukkan bagi demo dan testing lokal. Kalau stack dipasang di server yang dapat diakses orang lain, password ini wajib diganti (lewat fitur ganti password di dashboard) atau akunnya dihapus. Mode produksi (`docker-compose.prod.yml`) tidak membuat akun ini.

---

## 5. Ringkasan Environment Variables

### **Backend (`core-system/.env`)**
| Variabel | Default / Contoh | Deskripsi |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgres://postgres:<POSTGRES_PASSWORD>@localhost:5432/lembah_kopi_db?sslmode=disable` | Connection string PostgreSQL PostGIS. Password harus sama dengan `POSTGRES_PASSWORD` di `.env` root |
| `JWT_SECRET` | *(string minimal 32 karakter)* | Secret key enkripsi token login |
| `HTTP_ADDRESS` | `:8080` | Port listen server API |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Whitelist origin frontend |
| `MINIO_ENDPOINT` | `localhost:9000` | Host:port MinIO. Kosong = unggah foto CMS nonaktif (endpoint upload mengembalikan 503) |
| `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | `<MINIO_ROOT_USER>` / `<MINIO_ROOT_PASSWORD>` | Kredensial MinIO (wajib bila endpoint diisi). Harus sama dengan `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` di `.env` root |
| `MINIO_BUCKET` | `lembah-kopi` | Bucket foto; dibuat otomatis dengan akses baca anonim saat backend start |
| `MINIO_USE_SSL` | `false` | Gunakan HTTPS ke MinIO |
| `MINIO_PUBLIC_URL` | `http://localhost:9000` | URL MinIO yang dibuka browser untuk menampilkan foto |

> **Kompresi WebP** memakai biner `cwebp`. Mode full container sudah memasangnya di image. Untuk mode hybrid, pasang di host: `sudo apt install webp`. Tanpa `cwebp`, unggah foto gagal (503) tetapi fitur lain tetap berjalan.

### **Frontend (`web-dashboard/.env.local`)**
| Variabel | Default / Contoh | Deskripsi |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8080/api/v1` | URL API yang diakses browser |
| `API_BASE_URL` | `http://localhost:8080/api/v1` | URL API untuk server-side fetch di Next.js |

---

## 6. Manajemen Database & Migrasi Manual

Jika sewaktu-waktu data database perlu di-reset atau dimigrasikan ulang:

* **Reset Database total (Hapus volume & buat ulang dari nol):**
  ```bash
  make db-reset
  # atau: docker compose down -v && docker compose up -d postgres
  ```
* **Jalankan migrasi / re-seed tanpa menghapus volume:**
  ```bash
  make db-seed
  ```
* **Urutan file migrasi:**
  1. `000001_init_lembah_kopi_schema.up.sql` (Role, User, Petani, Lahan, PostGIS polygon)
  2. `000002_seed_initial_data.sql` (User admin & kelompok tani Glodogan)
  3. `000003_add_agronomy_monitoring_history.up.sql` (Aktivitas agronomi & monitoring pohon)
  4. `000004_extend_harvest_batch_traceability.up.sql` (Batch panen, pascaproses, dan penelusuran QR)
  5. `000005_add_audit_log.up.sql` (Tabel `log_audit` untuk audit trail)
  6. `000006_add_cms.up.sql` (Community Profile + CMS: pengaturan situs, produk kopi, media embed, agenda, galeri)
  7. `000007_add_titik_patokan.up.sql` (titik patokan/pin bernama di peta dashboard; sudah berisi pin utama "Lembah Kopi")
  8. `000008_add_patokan_osm.up.sql` (47 titik patokan hasil impor OpenStreetMap dalam radius 6 km; id berawalan `PTK-OSM-`)

> **Database yang sudah berjalan:** init script hanya jalan saat volume baru dibuat. Terapkan migrasi baru secara manual:
> `docker exec -i lembah_kopi_db psql -U postgres -d lembah_kopi_db -f /docker-migrations/000006_add_cms.up.sql`

---

## 7. Status Fitur Terkini (*Current Progress*)

Berikut rangkuman fitur yang sudah aktif dan terintegrasi:

1. **Dashboard Overview (`/dashboard`)**:
   * Statistik ringkasan (Total Lahan, Petani, Batch Aktif, Estimasi Panen).
   * **Peta GIS Interaktif**: Render poligon lahan nyata via PostGIS GeoJSON & Leaflet, auto-bounds camera, tooltip detail lahan & pemilik.
   * Tabel batch aktif & daftar aktivitas terbaru.
   * **Lapisan highlight peta** (tombol di kanan peta): *Ringkasan* (semua info saat hover), *Hama*, *Pemupukan*, *Tanah*. Tiap mode mewarnai poligon tembus pandang berikut legenda dan jumlah lahan; hover (atau ketuk di layar sentuh) menampilkan rinciannya. Data per lahan datang dari `GET /dashboard/overview` (`map_lahan[]`: `hama_aktif`, `pemupukan_terakhir`, `tanah_terakhir`, `varietas`, dst.; query di `repository/postgres/dashboard_land_summary.go`). Logika warna ada di `web-dashboard/src/features/dashboard/map-layers.ts`.
   * Ambang di `map-layers.ts` adalah **asumsi awal** yang perlu dikonfirmasi pendamping agronomi: pemupukan segar ≤ 90 hari dan lama > 180 hari; pH tanah ideal 5,5–6,5; status "Berisiko tertular" = tepi lahan ≤ 200 m dari lahan yang terserang aktif (perkiraan jarak saja, bukan model penyebaran hama).
   * **Titik patokan (pin bernama seperti Google Maps)**: pin merah "Lembah Kopi" (`PTK-LEMBAH-KOPI`, dibuat oleh migrasi 000007) dan pin tambahan berwarna menurut jenis (desa, ibadah, pendidikan, pemerintahan, kesehatan, jalan, lainnya). Tombol **Patokan** (tampil/sembunyi) dan **Tambah** (klik lokasi di peta, isi nama dan jenis) ada di kanan peta Ringkasan; klik pin untuk **Ubah**, **Pindahkan** (seret pin), **Hapus** (hanya SUPER_ADMIN), serta tautan "Buka di Google Maps" dan "Petunjuk arah". Pin biasa baru tampil dari zoom 14 dan labelnya dari zoom 15; pin utama selalu tampil dan berlabel. **47 pin bawaan berasal dari OpenStreetMap** (migrasi 000008, id `PTK-OSM-...`): popup-nya menyebut "Sumber data: OpenStreetMap" dengan tautan ke objek aslinya, dan peta menampilkan atribusi "© OpenStreetMap contributors" selama pin itu tampil (wajib oleh lisensi ODbL; jangan dihapus). Data tempat Google Maps sengaja TIDAK dipakai karena syarat layanannya melarang menyalin Places ke database sendiri dan menampilkannya di peta lain. Cakupan OpenStreetMap di desa terbatas (tidak ada puskesmas, warung, atau jembatan bernama); pengurus menambah/memperbaiki lewat tombol Tambah/Ubah. Memperbarui impor: jalankan `node core-system/scripts/osm-patokan/ambil-patokan-osm.mjs --out=<berkas migrasi baru>` lalu periksa hasilnya. Pin juga tampil (tanpa bisa diklik) di peta gambar lahan. API: `GET/POST /patokan`, `PUT/DELETE /patokan/{id}` (butuh login; belum ada di situs publik). Isi pin diketik pengguna dan ditulis sebagai HTML ke peta, sehingga selalu lewat `escapeHtml` di `web-dashboard/src/features/patokan/landmark-pins.ts` (ada tesnya). Koordinat dibatasi wilayah Indonesia untuk menangkap lintang/bujur tertukar.
   * Posisi awal semua peta ada di `web-dashboard/src/lib/map-defaults.ts` (Lembah Glodogan, Banyumas). Nilai ini hanya dipakai saat belum ada lahan; bila sudah ada, peta otomatis mengikuti lokasi poligon lahan yang tersimpan.
2. **Modul Manajemen Lahan (`/dashboard/lahan`)**:
   * Menampilkan daftar lahan terdaftar beserta status sertifikasi dan luas area.
   * **Modal Tambah Lahan**: Dialog form terintegrasi validasi Zod & dropdown pemilihan petani dari database.
3. **Autentikasi & Proxy**:
   * Login berbasis JWT Bearer token yang disimpan aman di `httpOnly` cookie (`access_token`).
   * Route Handlers di Next.js (`/api/*`) bertindak sebagai proxy aman ke `core-system`.
4. **Dokumentasi API**:
   * Spesifikasi lengkap OpenAPI 3.0 tersedia di `core-system/docs/openapi.yaml`.
5. **Audit Trail (`/dashboard/audit-log`, khusus SUPER_ADMIN)**:
   * Mencatat siapa melakukan apa pada resource apa (tambah/ubah/hapus, ganti kata sandi) serta login berhasil dan gagal. Body request dan password tidak pernah disimpan.
   * Dicatat lewat middleware `audit_middleware.go`. API: `GET /api/v1/audit-log` dengan filter `q`, `username`, `aksi`, `resource`, `from`, `to`, plus paginasi.
6. **Community Profile + CMS (backend saja; UI dashboard & `web-compro` menyusul)**:
   * Publik tanpa auth: `GET /api/v1/public/home` (hero, about, kontak, produk, media tayang, maks. 3 agenda mendatang, maks. 8 foto galeri; ber-header `Cache-Control`).
   * CMS (`/api/v1/cms/*`): pengaturan situs, produk kopi, media embed YouTube/Instagram (cukup tempel URL), agenda, galeri, dan `POST /cms/upload` (JPG/PNG maks. 10 MB, koreksi EXIF, maks. 1600 px, disimpan WebP di MinIO). Satu-satunya kolom unggah berkas di dashboard adalah komponen `ImageUploadField` (`web-dashboard/src/features/cms/components/image-upload-field.tsx`, dipakai di Profil & Hero, Katalog Kopi, dan Galeri Foto). Kolom ini bisa dipilih lewat tombol atau **diseret dan dilepas** (satu foto per kolom; berkas lain diabaikan dengan pemberitahuan). Aturan format/ukuran ada di `features/cms/image-upload.ts` (ada tesnya). Selama kolom tampil, foto yang dilepas di luar kotak dicegat agar browser tidak berpindah ke foto itu dan membuang isian formulir. Komponen unggah baru sebaiknya memakai ulang komponen ini, bukan membuat input berkas sendiri.
   * Hak akses: `SUPER_ADMIN` dan `ADMIN_KELOMPOK_TANI` dapat membaca/menambah/mengubah. Semua operasi `DELETE` CMS khusus `SUPER_ADMIN`. Admin dapat menyembunyikan media lewat `PUT /cms/media/{id}/tampil`.
   * Jalankan MinIO: `make minio` (API `:9000`, console `:9001`).
   * **Data contoh CMS** (untuk demo, agar seksi publik tidak kosong): dari folder `core-system`, jalankan
     `go run ./cmd/seed-cms-demo -password "<kata sandi superadmin>"`. Alat ini login ke API, mengunggah foto ilustrasi
     buatan sendiri, lalu mengisi profil, 4 produk, 3 video YouTube, 4 agenda, dan 6 foto galeri. Konten yang sudah ada
     tidak ditimpa. ID yang dibuat dicatat di `core-system/seed-cms-demo.status.json`; hapus bersih dengan
     `go run ./cmd/seed-cms-demo -password "..." -hapus` (profil dikembalikan seperti semula). Instagram tidak diisi karena
     butuh tautan postingan asli: tempel lewat tab Media Embed.
7. **Fitur produksi berstatus "Segera Hadir"** (permintaan dosen pada rapat 21 Nov 2026):
   * Saklar: `web-dashboard/src/lib/feature-flags.ts` → `PRODUKSI_SEGERA_HADIR`. Bernilai `true`: menu Panen Ceri,
     Pascaproses & Batch, dan Traceability bertanda "Segera" dan tidak bisa diklik; halamannya (juga bila dibuka lewat URL)
     diganti kartu "Segera Hadir"; widget panen/batch di Ringkasan dan tab Riwayat Panen di detail lahan ikut disembunyikan/ditandai.
   * Ubah ke `false` lalu bangun ulang dashboard untuk mengaktifkan kembali. Kode fitur tidak dihapus.

---

## 8. Panduan Troubleshooting (FAQ)

### Q1: `bind: address already in use` pada port 5432
* **Penyebab**: Service PostgreSQL bawaan host lokal Anda sedang aktif.
* **Solusi**: Matikan PostgreSQL lokal (`sudo systemctl stop postgresql`) atau ubah port host pada `docker-compose.yml` (misal `"5433:5432"` dan sesuaikan `DATABASE_URL`).

### Q2: Backend gagal start dengan error `JWT_SECRET must contain at least 32 characters`
* **Solusi**: Pastikan nilai `JWT_SECRET` pada `core-system/.env` memiliki panjang minimal 32 karakter (buat dengan `openssl rand -hex 32`, hasilnya 64 karakter).

### Q3: Peta GIS Leaflet error `window is not defined`
* **Solusi**: Leaflet membutuhkan objek browser (`window`). Komponen peta di `src/components/features/gis/dashboard-map.tsx` wajib diimpor menggunakan `dynamic(() => import(...), { ssr: false })`. Pola ini sudah diterapkan pada `dashboard-map-hero.tsx`.

### Q4: Koordinat Poligon terbalik di Peta
* **Penyebab**: PostGIS mengekspor GeoJSON dalam format `[Longitude, Latitude]`, sedangkan Leaflet membutuhkan `[Latitude, Longitude]`.
* **Solusi**: Selalu gunakan pembalik koordinat `[coord[1], coord[0]]` seperti yang sudah diimplementasikan di `dashboard-map.tsx`.

### Q5: Peta satelit menampilkan kotak abu-abu bertulis "Map data not yet available" saat di-zoom
* **Penyebab**: Esri World Imagery tidak punya citra asli di zoom 19 untuk area Desa Glodogan (zoom 17 dan 18 ada). Ini bukan galat aplikasi.
* **Solusi**: `web-dashboard/src/lib/map-tiles.ts` membatasi `SATELLITE_MAX_NATIVE_ZOOM = 18`; Leaflet lalu memperbesar tile zoom 18 sampai zoom 22. Semua peta memakai konstanta ini. Jangan dinaikkan tanpa mengecek ulang tile ke server Esri.

### Q6: Situs publik (`:3001`) tidak menampilkan konten CMS yang baru diubah
* **Penyebab**: Halaman memakai ISR (`revalidate = 60`), sehingga perubahan baru terlihat setelah kunjungan berikutnya melewati 60 detik. Pada 21 Nov 2026 container yang sudah berjalan 19 jam sempat berhenti menyegarkan cache sama sekali (selalu `x-nextjs-cache: HIT`).
* **Solusi**: `docker restart lembah_kopi_compro`, lalu muat halaman dua kali. Penyebab macetnya cache belum diketahui.

---

## 9. Menjalankan Pengujian (Testing)

Untuk memastikan seluruh kode backend dan frontend dalam kondisi sehat:
```bash
make test
```
* Backend Go: Menjalankan unit tests pada router, service, dan handler (`go test -v ./...`).
* Frontend Next.js: Menjalankan pemeriksaan tipe data TypeScript (`npm run typecheck`).
* Logika lapisan peta (`web-dashboard/src/features/dashboard/map-layers.test.ts`): `npm test` di folder `web-dashboard`. Memakai pengujian bawaan Node dan butuh Node 22.18 atau lebih baru (container produksi tidak menjalankannya).
