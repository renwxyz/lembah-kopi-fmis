/**
 * Saklar fitur dashboard.
 *
 * PRODUKSI_SEGERA_HADIR = true  -> menu Panen Ceri, Pascaproses & Batch, dan Traceability
 *   tampil dengan tanda "Segera Hadir", halamannya diganti kartu pemberitahuan, dan widget
 *   panen/batch di halaman Ringkasan disembunyikan.
 * PRODUKSI_SEGERA_HADIR = false -> semua fitur produksi aktif kembali seperti semula.
 *
 * Kode fitur produksi tidak dihapus, hanya dijaga oleh saklar ini.
 */
export const PRODUKSI_SEGERA_HADIR = true;
