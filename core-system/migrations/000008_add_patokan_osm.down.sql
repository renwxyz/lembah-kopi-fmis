-- Menghapus semua titik patokan impor OpenStreetMap (id berawalan PTK-OSM-).
-- Pin yang dibuat pengurus sendiri dan pin utama Lembah Kopi tidak tersentuh.
DELETE FROM titik_patokan WHERE id_patokan LIKE 'PTK-OSM-%';
