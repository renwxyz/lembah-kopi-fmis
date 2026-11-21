-- Alamat artikel (slug) mengikuti judul selama artikel belum pernah terbit, lalu dikunci saat pertama
-- terbit supaya tautan yang sudah dibagikan tidak putus. Hanya menambah kolom pada cms_artikel.
ALTER TABLE cms_artikel ADD COLUMN IF NOT EXISTS slug_dikunci BOOLEAN NOT NULL DEFAULT FALSE;

-- Artikel yang sudah terbit sebelum migrasi ini dianggap sudah dibagikan: alamatnya dikunci.
UPDATE cms_artikel SET slug_dikunci = TRUE WHERE status = 'TERBIT' AND slug_dikunci = FALSE;
