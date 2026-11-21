-- Artikel: laporan kegiatan dan cerita ladang untuk situs profil publik (web-compro),
-- ditulis admin dari dashboard. Isi artikel disimpan sebagai daftar blok (JSONB):
--   {"tipe":"paragraf","teks":"..."}, {"tipe":"subjudul","teks":"..."},
--   {"tipe":"gambar","foto_key":"artikel/<32hex>.webp","keterangan":"..."}
-- Hanya status TERBIT yang tampil di sisi publik. Migrasi ini hanya menambah tabel baru.
CREATE TABLE IF NOT EXISTS cms_artikel (
    id_artikel VARCHAR(30) PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    judul VARCHAR(150) NOT NULL,
    ringkasan VARCHAR(300) NOT NULL DEFAULT '',
    header_foto_key VARCHAR(200),
    isi JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(10) NOT NULL DEFAULT 'DRAF' CHECK (status IN ('DRAF', 'TERBIT')),
    tanggal_terbit DATE NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cms_artikel_terbit ON cms_artikel (status, tanggal_terbit DESC, created_at DESC);
