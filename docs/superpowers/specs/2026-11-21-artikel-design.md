# Bagian "Artikel" untuk situs profil dan dashboard — Rancangan

Tanggal: 21 Nov 2026. Status: menunggu persetujuan user (Renisa).

## 1. Tujuan dan alasan

Admin kelompok tani perlu menulis artikel biasa tentang ladang kopi dan kegiatannya:
laporan kegiatan yang sudah selesai, cerita tentang apa yang sedang terjadi di ladang,
dan kabar kegiatan yang akan datang. Artikel tampil di situs profil publik (`web-compro`)
dan seluruhnya ditulis, diunggah, dan dikelola dari dashboard oleh admin dan super admin.
Penulisnya orang non-teknis, jadi cara menulis harus mudah dan sulit membuat tampilan rusak.

Dari permintaan user:
- Beranda punya bagian "Artikel" berupa daftar artikel. Diklik, terbuka halaman baru berisi artikel penuh.
- Tiap artikel punya gambar header besar (showcase). Gambar tambahan di tengah tulisan juga bisa diunggah.
- Semua isian lewat dashboard (admin dan super admin). Ada isi contoh (dummy).

## 2. Tujuan, bukan-tujuan, hal yang harus dihindari

**Tujuan:** daftar + halaman artikel penuh di situs publik; editor berbentuk blok di dashboard;
isi contoh yang rapi untuk demo.

**Bukan tujuan (sengaja tidak dibuat sekarang):** komentar, kategori/tag, pencarian, paginasi,
teks tebal/miring/tautan di dalam paragraf, jadwal terbit otomatis, nama penulis, sitemap/SEO lanjutan,
RSS, tombol bagikan, banyak bahasa, riwayat revisi, ubah alamat (slug) manual.

**Harus dihindari:** artikel draf bocor ke publik (termasuk lewat alamat langsung); gambar 404
di artikel; admin bisa merusak tampilan halaman; data produksi atau tabel lain terpengaruh migrasi.

## 3. Pendekatan yang dipertimbangkan

Pertanyaan utamanya: bagaimana isi artikel dan gambar di tengah tulisan dimasukkan.

| | Cara | Untung | Rugi |
|---|---|---|---|
| **A (dipilih user)** | Blok yang bisa ditambah, digeser, dihapus: paragraf, subjudul, gambar + keterangan | Tanpa kode yang dipelajari; tampilan publik selalu rapi; isi tersimpan terstruktur dan aman; cocok dengan formulir CMS yang ada | Tidak ada teks tebal atau tautan di tengah kalimat |
| B | Satu kotak teks dengan penanda gambar `![ket](kunci)` | Fleksibel | Admin melihat kode; penanda mudah rusak; perlu penerjemah penanda |
| C | Editor seperti Word (WYSIWYG) | Paling nyaman | Pekerjaan terbesar; pustaka editor baru; perlu pembersihan HTML di publik; risiko bentrok dengan Next.js 16.4.2 |

A dipilih user ("Blok aja gapapa"). A bisa ditingkatkan nanti (misalnya jenis blok baru) tanpa membuang artikel lama.

## 4. Keputusan user

- Isi berbentuk blok (A). Artikel ditulis admin: laporan kegiatan, cerita ladang, rencana kegiatan.
- Daftar di beranda; klik membuka halaman artikel sendiri dengan gambar header besar.
- Gambar tambahan di tengah tulisan bisa diunggah. Semua input dari dashboard admin dan super admin.
- Ada isi contoh.

## 5. Keputusan saya (belum dikonfirmasi user; mudah diubah)

1. **Status Draf / Terbit.** Admin menulis kabar "akan terjadi" dan laporan yang belum selesai, jadi draf perlu ada. Hanya `TERBIT` tampil di publik.
2. **Beranda menampilkan 3 artikel terbaru** + tautan "Lihat semua artikel" ke halaman `/artikel` (maksimal 50 terbaru, tanpa paginasi). Bagian Artikel disembunyikan bila belum ada yang terbit (sama seperti Media/Agenda/Galeri).
3. **Posisi di beranda: sesudah Katalog Kopi.** Item menu "Artikel" ditambahkan di navbar.
4. **Alamat artikel (slug)** dibuat otomatis dari judul saat artikel dibuat dan tidak berubah walau judul diedit (tautan yang sudah dibagikan tidak putus).
5. **Syarat Terbit:** judul, ringkasan, gambar header, dan minimal 1 blok paragraf. Draf hanya wajib judul.
6. **Tanggal terbit** diisi admin (bawaan: hari ini, WIB); dipakai untuk urutan (terbaru dulu) dan ditampilkan.
7. **Hapus hanya super admin** (aturan yang sudah berlaku untuk seluruh CMS). Admin dan super admin boleh membuat dan mengubah.
8. **Batas isi:** judul 150 karakter, ringkasan 300, subjudul 120, paragraf 5000, keterangan gambar 200, maksimal 60 blok.
9. **Tombol Simpan melekat (sticky) + penanda "perubahan belum disimpan"**, karena foto yang diunggah baru terpasang ke artikel setelah Simpan.
10. **Isi contoh: 4 artikel** (3 terbit: laporan kegiatan selesai, cerita ladang, rencana kegiatan; 1 draf untuk memperlihatkan status), masing-masing dengan header dan 1–2 gambar di tengah. Teks bersifat umum, tanpa angka, nama orang, atau tanggal kejadian yang dikarang, supaya tidak disangka laporan asli saat demo.

## 6. Rancangan teknis

### 6.1 Data (migrasi `000009_add_artikel`)
Tabel baru `cms_artikel` (hanya menambah; `down` hanya menghapus tabel ini):
`id_artikel` VARCHAR(30) PK (awalan `ART-`, lewat `newIdentifier`), `slug` VARCHAR(100) UNIQUE,
`judul` VARCHAR(150), `ringkasan` VARCHAR(300), `header_foto_key` VARCHAR(200),
`isi` JSONB (daftar blok), `status` ('DRAF'|'TERBIT'), `tanggal_terbit` DATE,
`created_at`, `updated_at`; indeks pada (status, tanggal_terbit DESC, created_at DESC).

Blok: `{"tipe":"paragraf","teks":"…"}`, `{"tipe":"subjudul","teks":"…"}`,
`{"tipe":"gambar","foto_key":"artikel/<32hex>.webp","keterangan":"…"}`. Tipe tak dikenal ditolak (bukan dibuang diam-diam).
Respons API menambahkan `foto_url` pada blok gambar.

Slug: huruf kecil ASCII, spasi jadi `-`, tanda baca dibuang, maksimal 80 karakter; kosong jadi `artikel`; bentrok diberi akhiran `-2`, `-3`.

### 6.2 API (`core-system`, mengikuti pola galeri/produk)
- Admin (SUPER_ADMIN dan ADMIN_KELOMPOK_TANI): `GET /cms/artikel` (semua status), `POST /cms/artikel`, `GET /cms/artikel/{id}`, `PUT /cms/artikel/{id}`. `DELETE /cms/artikel/{id}` hanya SUPER_ADMIN. Dipasang di grup rute yang sama dengan CMS lain, sehingga audit log mencatatnya otomatis.
- Publik tanpa token: `GET /public/artikel` (TERBIT, terbaru dulu, maksimal 50, tanpa isi) dan `GET /public/artikel/{slug}` (lengkap; DRAF atau tidak ada = 404).
- `GET /public/home` mendapat field `artikel`: 3 terbaru, hanya data kartu (tanpa isi).
- Upload: tambah folder `artikel` (header dan gambar tengah memakai folder yang sama) dan perluas `imageKeyPattern` menjadi `^(hero|produk|galeri|artikel)/…`.
- Pembersihan file: saat `PUT`, hapus dari MinIO gambar yang tidak lagi dirujuk (header lama, gambar blok yang dibuang); saat `DELETE`, hapus header dan semua gambar blok. Kegagalan hapus file hanya dicatat (pola `removeImage`). Gambar yang diunggah tapi tak pernah disimpan tetap menjadi sisa seperti di formulir lain (di luar lingkup).
- Endpoint publik baru tidak boleh membuat situs menampilkan data basi: situs mengambilnya tanpa cache; header cache API disamakan dengan `PublicHome` atau lebih ketat.

### 6.3 Situs publik (`web-compro`, Next.js 16.4.2)
- Komponen bagian beranda baru (pola `gallery-section`/`agenda-section`) berisi kartu: gambar header, tanggal, judul, ringkasan.
- Halaman baru `/artikel` (daftar) dan `/artikel/[slug]` (penuh). Keduanya `force-dynamic` dan fetch `cache: "no-store"` (alasan sama dengan beranda: foto/teks baru harus langsung tampil dan foto lama sudah dihapus dari MinIO). Slug tak ada atau DRAF memakai `notFound()`. Metadata (judul, deskripsi, gambar og) dari artikel.
- Halaman penuh: header selebar layar dengan gradasi gelap seperti hero (agar navbar transparan tetap terbaca), tanggal dan judul di atas gambar; isi dalam kolom baca sekitar 720px; paragraf mempertahankan baris baru; subjudul sebagai `h2`; blok gambar berupa `figure` lebar kolom dengan keterangan di bawah; tautan "← Semua artikel".
- Navbar dan footer saat ini memakai tautan `#bagian` yang hanya benar di beranda. Di halaman artikel harus menjadi `/#bagian`; pengamat "menu aktif" hanya relevan di beranda. Cek tata letak menu di lebar ±1024px karena item bertambah menjadi tujuh.
- `getPublicHomeData` sekarang mengubah semua kegagalan menjadi `null`. Untuk detail artikel, status 404 dari API harus menjadi `notFound()`, sedangkan API mati/galat harus menampilkan halaman galat (`error.tsx`), bukan 404 palsu.
- Memakai `<img>` biasa seperti sisa situs; `alt` dari keterangan atau judul.

### 6.4 Dashboard (`web-dashboard`, Next.js 16.4.2)
Catatan: `web-dashboard/AGENTS.md` mewajibkan membaca dokumentasi Next.js di `node_modules/next/dist/docs/` sebelum menulis kode.
- Tab baru "Artikel" di `/dashboard/cms` dengan komponen `ArticlesManager` (pola `gallery-manager`/`products-manager`).
- Daftar: gambar kecil, judul, lencana Draf/Terbit, tanggal, Edit, Hapus (hanya tampil untuk SUPER_ADMIN, sama seperti galeri).
- Form: judul, ringkasan, gambar header (`ImageUploadField`, folder `artikel`), tanggal terbit, status, dan editor blok (tambah Paragraf/Subjudul/Gambar; tiap blok punya ↑ ↓ Hapus; blok gambar memuat pengunggah foto + keterangan).
- Rute proxy `web-dashboard/src/app/api/cms/artikel/route.ts` dan `[id]/route.ts`, tipe, fungsi API, dan hook di `features/cms`; perluas tipe `folder` pada `ImageUploadField` dan `uploadCmsImage` dengan `"artikel"`.
- Teks antarmuka bahasa Indonesia; memakai komponen dan token visual yang sudah ada.

### 6.5 Isi contoh
Perluas `core-system/cmd/seed-cms-demo`: catat ID artikel di file status, dukung `-hapus`, buat 4 artikel lewat API resmi (login admin), gambar dibuat oleh generator `art.go`. Perbarui `seed_test.go`. Data hanya terisi di database lokal; produksi tidak otomatis terisi.

Login: alat ini butuh kata sandi SUPER_ADMIN (flag `-password` atau env `ADMIN_PASSWORD`); kata sandi itu tidak ada di `.env`. Cara pengisinya dan pengujian ujung-ke-ujung lewat dashboard menunggu keputusan user (lihat bagian pertanyaan pada pesan penyerahan): akun SUPER_ADMIN sementara berkata sandi acak yang dibuat dengan `cmd/seed-admin` lalu dihapus di akhir, atau user menjalankan perintah seed sendiri.

### 6.6 Migrasi dan penerapan
- Migrasi tidak berjalan otomatis. Daftarkan `000009` di `Makefile` (daftar `-f`) dan `docker/init-db.sh` (hanya jalan saat volume DB kosong).
- DB lokal yang sudah berjalan: terapkan manual, `docker exec lembah_kopi_db psql -U postgres -d lembah_kopi_db -f /docker-migrations/000009_add_artikel.up.sql`. **Jangan** `docker compose down -v` atau `make db-reset` (menghapus data dan memunculkan lagi lahan Temanggung). `make` tidak ada di laptop ini.
- Bangun ulang kontainer `core-system`, `web-dashboard`, `web-compro` (`docker compose up -d --build ...`). Tambahkan langkah migrasi ke `deploy/DEPLOYMENT_GUIDE.md` (saat ini tidak ada bagian migrasi).

### 6.7 Pengujian
- Go: validasi blok/status/slug/batas, pembersihan gambar saat ubah/hapus, tes router (peran, publik tanpa token, DRAF = 404), mengikuti `cms_service_test.go` dan `cms_router_test.go`.
- Dashboard: tes untuk fungsi bantu blok (tambah, geser, hapus) mengikuti `image-upload.test.ts`; typecheck dan lint.
- Situs publik: typecheck dan lint; pemeriksaan nyata di kontainer: artikel terbit tampil pada permintaan pertama, draf tidak muncul (juga lewat alamat langsung), tidak ada gambar 404, navbar benar di halaman artikel.

## 7. Diserahkan ke pembangun
Nama berkas dan komponen, detail visual sesuai token yang ada, cara peringatan "perubahan belum disimpan" (misalnya `beforeunload`), teks Indonesia pada label, dan urutan pengerjaan.

## 8. Pembaruan (21 Nov 2026, atas permintaan user setelah tinjauan akhir)

User meminta hal-hal yang semula sengaja tidak ditangani (bagian 2) dan catatan kecil dari tinjauan akhir ikut dikerjakan. Bagian ini **menggantikan** bagian 2 dan 5 di mana bertentangan.

**Sekarang ditangani (tidak lagi bukan-tujuan):**
- **Halaman per halaman:** `/artikel` menampilkan 9 artikel per halaman (`?halaman=N`); API `GET /public/artikel?page=&page_size=` (bawaan 1 dan 9, maksimal 50) mengembalikan `{items, total, page, page_size}`.
- **Alamat artikel (slug):** mengikuti judul selama artikel belum pernah terbit, lalu **terkunci saat pertama terbit** (kolom `slug_dikunci`, migrasi `000010`). Artikel yang sudah terbit tetap terkunci walau dikembalikan ke Draf. Huruf beraksen ditransliterasi ("Café" menjadi "cafe").
- **Terjadwal:** artikel `TERBIT` bertanggal di masa depan (WIB) belum tampil di publik (daftar, beranda, dan alamat langsung) dan tampil otomatis pada tanggalnya. Di dashboard berlabel "Terjadwal". Tanggal dikosongkan = server memakai hari ini (WIB) saat disimpan.
- **Tautan di paragraf:** alamat web (`http://`, `https://`, `www.`) di dalam paragraf otomatis menjadi tautan yang dibuka di tab baru (`rel="noopener noreferrer nofollow"`); skema lain tidak pernah menjadi tautan.
- **Foto yatim:** pembersih berkala (lihat `deploy/DEPLOYMENT_GUIDE.md`) dan alat manual `cmd/cms-orphans`. Satu foto tidak boleh dipakai dua artikel (ditolak server).
- **Pembatas laju endpoint publik:** 30 permintaan/detik, burst 120, per alamat IP. Sengaja longgar karena situs publik memanggil API dari satu IP kontainernya.
- **Pengaturan ringan untuk footer:** `GET /public/pengaturan`.
- **Pengunggah foto:** tombol terpisah "Pilih dari Galeri / Berkas" dan "Ambil Foto dengan Kamera" (atribut `capture` memaksa kamera di sebagian Android); Simpan menunggu foto selesai diunggah.
- **Rute proxy dashboard:** semua rute `[id]` menolak id yang tidak berformat `[A-Za-z0-9_-]{1,64}`.
- **Editor:** penghitung karakter per code point, label dan `aria-label` yang unik, fokus kembali ke tombol geser, `aria-live` pada status simpan, state galat saat daftar gagal dimuat.
- **Galat:** awalan pesan blok seragam ("data tidak valid: blok ke-N: ..."); isi permintaan di atas 1 MiB mendapat pesan "terlalu besar"; galat validasi berstatus **400** (konvensi proyek), bukan 422.
- **Menu "Artikel"** di halaman `/artikel` dan footer menuju `/artikel`.

**Titik patokan peta (di luar fitur Artikel):** admin kini boleh **menghapus** pin (sebelumnya hanya super admin). Pin utama (kategori `UTAMA`, lokasi Lembah Kopi) tidak bisa dihapus siapa pun (server menolak). Tombol Hapus ada di popup pin dan di dialog Ubah.

**Tetap di luar lingkup:** komentar, kategori/tag, pencarian, nama penulis, RSS, teks tebal/miring di dalam paragraf.
