/** Peran yang boleh menambah, mengubah, memindahkan, dan menghapus titik patokan di peta. */
export function canEditLandmarks(role: string | undefined): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN_KELOMPOK_TANI";
}

/**
 * Admin dan super admin boleh menghapus pin. Pin utama (kategori UTAMA, lokasi Lembah Kopi sendiri)
 * tidak bisa dihapus siapa pun: ubah atau pindahkan saja (server juga menolaknya).
 */
export function canDeleteLandmark(role: string | undefined, kategori: string): boolean {
  return canEditLandmarks(role) && kategori !== "UTAMA";
}
