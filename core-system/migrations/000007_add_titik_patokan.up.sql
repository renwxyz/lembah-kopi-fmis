-- Titik patokan (landmark) di peta dashboard: pin bernama seperti di Google Maps,
-- agar siapa pun yang melihat peta mudah menemukan arah dan lokasi kebun.

CREATE TABLE IF NOT EXISTS titik_patokan (
    id_patokan VARCHAR(30) PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    kategori VARCHAR(20) NOT NULL DEFAULT 'LAINNYA'
        CHECK (kategori IN ('UTAMA', 'DESA', 'IBADAH', 'PENDIDIKAN', 'PEMERINTAHAN', 'KESEHATAN', 'JALAN', 'LAINNYA')),
    -- Batas kasar wilayah Indonesia; menangkap salah tukar lintang dan bujur.
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -11.5 AND 6.5),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN 94 AND 142),
    keterangan VARCHAR(300) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Pin utama: lokasi Lembah Kopi (koordinat dari pengurus, 21 Nov 2026). Ini data konfigurasi
-- nyata, bukan data contoh, jadi ikut dibuat juga di production.
INSERT INTO titik_patokan (id_patokan, nama, kategori, latitude, longitude, keterangan)
VALUES (
    'PTK-LEMBAH-KOPI',
    'Lembah Kopi',
    'UTAMA',
    -7.352097494360444,
    109.10228688039307,
    'J4X3+92, Kedunggandu, Glempang, Kec. Pekuncen, Kabupaten Banyumas, Jawa Tengah 53164'
)
ON CONFLICT (id_patokan) DO NOTHING;
