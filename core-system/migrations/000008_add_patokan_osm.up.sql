-- Titik patokan dari OpenStreetMap di sekitar Lembah Kopi (radius 6 km).
--
-- Dibuat oleh core-system/scripts/osm-patokan/ambil-patokan-osm.mjs pada 2026-11-21
-- (sumber data: Overpass API, overpass.kumi.systems).
-- Isi: 47 titik (PEMERINTAHAN 4, PENDIDIKAN 6, IBADAH 4, DESA 25, LAINNYA 8).
--
-- Sumber dan lisensi: (c) OpenStreetMap contributors, lisensi ODbL
-- https://www.openstreetmap.org/copyright. Dashboard wajib menampilkan atribusi ini di peta
-- selama pin ini tampil.
--
-- Konvensi: id berawalan 'PTK-OSM-' diikuti jenis dan nomor objek OpenStreetMap
-- (n = node, w = way, r = relation), contoh PTK-OSM-n123 -> openstreetmap.org/node/123.
-- Dashboard memakai awalan ini untuk menampilkan "Sumber: OpenStreetMap".
--
-- Aman dijalankan ulang: baris yang sudah ada (termasuk yang sudah diubah pengurus) tidak
-- ditimpa. Cakupan OpenStreetMap di desa tidak selengkap Google Maps; pengurus bisa menambah
-- atau memperbaiki pin lewat tombol Tambah/Ubah di peta.

INSERT INTO titik_patokan (id_patokan, nama, kategori, latitude, longitude, keterangan)
VALUES
    ('PTK-OSM-w851054994', 'Kantor Desa Banjaranyar', 'PEMERINTAHAN', -7.364290, 109.074883, 'Kantor desa'), -- ~3,3 km
    ('PTK-OSM-w851054982', 'Polsek Pekuncen', 'PEMERINTAHAN', -7.363739, 109.074555, 'Kantor polisi'), -- ~3,3 km
    ('PTK-OSM-n9821946112', 'Kantor Kecamatan Pekuncen', 'PEMERINTAHAN', -7.367128, 109.072043, 'Kantor kecamatan'), -- ~3,7 km
    ('PTK-OSM-w851110907', 'Kantor Desa Karanglo', 'PEMERINTAHAN', -7.396011, 109.119176, 'Kantor desa'), -- ~5,2 km
    ('PTK-OSM-w851260625', 'SMK Ma''arif NU 1 Pekuncen', 'PENDIDIKAN', -7.367309, 109.080391, 'Sekolah'), -- ~3,0 km
    ('PTK-OSM-w851260618', 'MTs Ma''arif NU 1 Pekuncen', 'PENDIDIKAN', -7.367046, 109.080046, 'Sekolah'), -- ~3,0 km
    ('PTK-OSM-w851260616', 'MI Ma''arif NU 01 Pekuncen', 'PENDIDIKAN', -7.366976, 109.079779, 'Sekolah'), -- ~3,0 km
    ('PTK-OSM-w851260657', 'SDN Banjaranyar', 'PENDIDIKAN', -7.365818, 109.078658, 'Sekolah'), -- ~3,0 km
    ('PTK-OSM-w1093260633', 'SD Negeri Karanglo', 'PENDIDIKAN', -7.395741, 109.119159, 'Sekolah'), -- ~5,2 km
    ('PTK-OSM-w1093260640', 'MI Muhammadiyah Karanglo', 'PENDIDIKAN', -7.396870, 109.119118, 'Sekolah'), -- ~5,3 km
    ('PTK-OSM-w851260678', 'Masjid Al-Falah', 'IBADAH', -7.365902, 109.080345, 'Masjid'), -- ~2,9 km
    ('PTK-OSM-n10196098981', 'Masjid Jami Baitul Muqorrobin', 'IBADAH', -7.390988, 109.125484, 'Masjid'), -- ~5,0 km
    ('PTK-OSM-w883601757', 'Masjid At-Taqwa Karanglo', 'IBADAH', -7.396396, 109.116219, 'Masjid'), -- ~5,2 km
    ('PTK-OSM-w197730119', 'Masjid Patuguran', 'IBADAH', -7.332196, 109.054203, 'Masjid'), -- ~5,8 km
    ('PTK-OSM-n10800099638', 'Glempang', 'DESA', -7.354195, 109.093915, 'Desa'), -- ~1,0 km
    ('PTK-OSM-n11057862868', 'Tumiyang', 'DESA', -7.359041, 109.109044, 'Desa'), -- ~1,1 km
    ('PTK-OSM-n10800099632', 'Legok', 'DESA', -7.352550, 109.086454, 'Dusun'), -- ~1,7 km
    ('PTK-OSM-n10800099631', 'Karang Pundung', 'DESA', -7.358024, 109.087120, 'Dusun'), -- ~1,8 km
    ('PTK-OSM-n11079757723', 'Pekuncen', 'DESA', -7.353976, 109.083767, 'Desa'), -- ~2,1 km
    ('PTK-OSM-n10800070980', 'Temempek', 'DESA', -7.367723, 109.090044, 'Dusun'), -- ~2,2 km
    ('PTK-OSM-n10800099635', 'Pojok', 'DESA', -7.364137, 109.085844, 'Dusun'), -- ~2,3 km
    ('PTK-OSM-n11084939164', 'Karangtengah', 'DESA', -7.364361, 109.120524, 'Desa'), -- ~2,4 km
    ('PTK-OSM-n10800070978', 'Pasiraman Lor', 'DESA', -7.366262, 109.084612, 'Desa'), -- ~2,5 km
    ('PTK-OSM-n10800099633', 'Jatisari', 'DESA', -7.356082, 109.079201, 'Dusun'), -- ~2,6 km
    ('PTK-OSM-n10800070977', 'Pasiraman Kidul', 'DESA', -7.368008, 109.084325, 'Desa'), -- ~2,7 km
    ('PTK-OSM-n10800099636', 'Tipar', 'DESA', -7.371683, 109.086948, 'Dusun'), -- ~2,8 km
    ('PTK-OSM-n10800013081', 'Parakansinjang Tengah', 'DESA', -7.363662, 109.078647, 'Dusun'), -- ~2,9 km
    ('PTK-OSM-n10800070979', 'Karang Salam', 'DESA', -7.373321, 109.086220, 'Dusun'), -- ~3,0 km
    ('PTK-OSM-n10982556190', 'Lebaksiu', 'DESA', -7.371341, 109.122133, 'Desa'), -- ~3,1 km
    ('PTK-OSM-n11043195785', 'Banjaranyar', 'DESA', -7.363967, 109.073961, 'Desa'), -- ~3,4 km
    ('PTK-OSM-n1308712217', 'Karangklesem', 'DESA', -7.378949, 109.086004, 'Desa'), -- ~3,5 km
    ('PTK-OSM-n1308701189', 'Candinegara', 'DESA', -7.382886, 109.094267, 'Desa'), -- ~3,5 km
    ('PTK-OSM-n1308686581', 'Cikembulan', 'DESA', -7.385572, 109.104264, 'Desa'), -- ~3,7 km
    ('PTK-OSM-n10982556193', 'Kranggan', 'DESA', -7.340228, 109.069004, 'Desa'), -- ~3,9 km
    ('PTK-OSM-n1308720873', 'Kalisari', 'DESA', -7.387495, 109.109802, 'Desa'), -- ~4,0 km
    ('PTK-OSM-n10982706368', 'Sambirata', 'DESA', -7.372447, 109.136853, 'Desa'), -- ~4,4 km
    ('PTK-OSM-n10982556194', 'Cikawung', 'DESA', -7.382268, 109.072448, 'Desa'), -- ~4,7 km
    ('PTK-OSM-n10982706366', 'Panembangan', 'DESA', -7.384003, 109.131789, 'Desa'), -- ~4,8 km
    ('PTK-OSM-n1308686902', 'Karanglo', 'DESA', -7.391609, 109.123521, 'Desa'), -- ~5,0 km
    ('PTK-OSM-w1161175231', 'Lapangan Olahraga Desa Banjaranyar', 'LAINNYA', -7.365155, 109.077484, 'Lapangan olahraga'), -- ~3,1 km
    ('PTK-OSM-n1070164269', 'Igir Karas', 'LAINNYA', -7.361944, 109.068889, 'Puncak / bukit'), -- ~3,8 km
    ('PTK-OSM-w1225722742', 'Stasiun Karangsari', 'LAINNYA', -7.382532, 109.121133, 'Stasiun kereta api'), -- ~4,0 km
    ('PTK-OSM-n13990014166', 'Curug Cipendok', 'LAINNYA', -7.337203, 109.136326, 'Objek wisata'), -- ~4,1 km
    ('PTK-OSM-n1070164201', 'Igir Jakatingkir', 'LAINNYA', -7.339167, 109.063611, 'Puncak / bukit'), -- ~4,5 km
    ('PTK-OSM-n1070189671', 'Igir Sangkur', 'LAINNYA', -7.390833, 109.070000, 'Puncak / bukit'), -- ~5,6 km
    ('PTK-OSM-w197730120', 'Stasiun Patuguran', 'LAINNYA', -7.328174, 109.057713, 'Stasiun kereta api'), -- ~5,6 km
    ('PTK-OSM-n1070186378', 'Gunung Cau', 'LAINNYA', -7.379167, 109.058333, 'Puncak / bukit') -- ~5,7 km
ON CONFLICT (id_patokan) DO NOTHING;
