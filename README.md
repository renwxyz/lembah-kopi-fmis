# Lembah Kopi FMIS

Sistem informasi manajemen lahan dan ketertelusuran kopi untuk Kelompok Tani Glodogan, lengkap dengan situs profil publik dan CMS. Seluruh sistem dijalankan lewat Docker Compose.

## Cara menjalankan

Prasyarat: **Docker Desktop** (atau Docker Engine + Compose v2) yang sudah menyala, dan koneksi internet untuk build pertama.

```bash
# 1. Salin template environment
cp .env.example .env              # PowerShell: Copy-Item .env.example .env

# 2. Isi .env dengan nilai milik Anda (lihat catatan di bawah)

# 3. Bangun dan jalankan semua service
docker compose up --build
```

Build pertama memakan beberapa menit (mengunduh image dan mengompilasi 3 aplikasi). Setelah semua service berstatus *healthy*, buka alamat di tabel port. Tambahkan `-d` agar berjalan di latar belakang.

**Mengisi `.env`.** Ada 4 nilai: `POSTGRES_PASSWORD`, `JWT_SECRET`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`. Cukup huruf dan angka, tanpa tanda kutip. `JWT_SECRET` minimal 32 karakter. Contoh membuat nilai acak (Git Bash / WSL / macOS / Linux):

```bash
openssl rand -hex 24    # untuk password
openssl rand -hex 32    # untuk JWT_SECRET
```

File `.env` berisi rahasia dan tidak ikut ke Git maupun image Docker. Jangan dikirim ke siapa pun; yang dibagikan hanya `.env.example`.

**Menghentikan:**

```bash
docker compose down        # data tetap tersimpan di volume Docker
docker compose down -v     # HATI-HATI: ikut menghapus seluruh data database dan foto
```

## Port yang dipakai

| Alamat | Isi |
|---|---|
| http://localhost:3000 | Dashboard admin (login) |
| http://localhost:3001 | Situs profil publik |
| http://localhost:8080 | API (cek: `/healthz`, dokumentasi: `/swagger/index.html`) |
| http://localhost:9001 | Konsol MinIO (login dengan `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`) |
| localhost:9000 | MinIO, alamat foto yang dibuka browser |
| localhost:5432 | PostgreSQL + PostGIS |

Pastikan port-port tersebut tidak sedang dipakai aplikasi lain.

## Daftar service

| Service | Fungsi | Sumber |
|---|---|---|
| `postgres` | Database PostgreSQL 16 + PostGIS; skema dan data awal dibuat otomatis saat pertama jalan | image `postgis/postgis:16-3.4-alpine` |
| `minio` | Penyimpanan foto CMS | image `pgsty/minio:latest` |
| `core-system` | API backend (Go) | [core-system/Dockerfile](core-system/Dockerfile) |
| `web-dashboard` | Dashboard admin (Next.js) | [web-dashboard/Dockerfile](web-dashboard/Dockerfile) |
| `web-compro` | Situs profil publik (Next.js) | [web-compro/Dockerfile](web-compro/Dockerfile) |

## Akun demo

Data awal memuat akun `superadmin` dan `admin_glodogan` dengan password `AdminLembahKopi2026!`.

> **Hanya untuk demo lokal.** Password ini tertulis publik di repositori, jadi **wajib diganti** (lewat fitur ganti password di dashboard) atau akunnya dihapus sebelum aplikasi dipasang di server yang dapat diakses orang lain. Konfigurasi produksi (`docker-compose.prod.yml`) tidak membuat akun ini.

## Masalah yang sering muncul

* **`required variable ... is missing`**: file `.env` belum dibuat atau ada nilai yang kosong. Ulangi langkah 1 dan 2.
* **`port is already allocated`**: ada aplikasi lain yang memakai port di tabel di atas. Hentikan dulu aplikasi itu.
* **API gagal login ke database setelah `.env` diganti**: password database hanya dipakai saat volume dibuat pertama kali. Kembalikan nilai `POSTGRES_PASSWORD` yang lama, atau (kalau datanya boleh hilang) jalankan `docker compose down -v` lalu ulangi.

## Struktur repositori

* [core-system/](core-system): API backend (Go, Chi, PostGIS, JWT)
* [web-dashboard/](web-dashboard): dashboard admin (Next.js, Leaflet)
* [web-compro/](web-compro): situs profil publik (Next.js)
* [docker/](docker): skrip inisialisasi database
* [docker-compose.yml](docker-compose.yml): stack lokal/demo; [docker-compose.prod.yml](docker-compose.prod.yml): produksi (lihat [deploy/DEPLOYMENT_GUIDE.md](deploy/DEPLOYMENT_GUIDE.md))
* [HANDOVER.md](HANDOVER.md): panduan developer (menjalankan tanpa Docker penuh, struktur kode, pemecahan masalah)

---

Pengembangan proyek ini dibantu alat AI (Claude Code dan GitHub Copilot), lalu ditinjau dan diuji oleh tim.
