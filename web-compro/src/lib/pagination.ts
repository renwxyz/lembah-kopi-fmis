const MAX_PAGE = 100000;

/** Membaca ?halaman=: hanya angka bulat positif yang dipakai; selain itu halaman 1. */
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || !/^\d+$/.test(raw)) return 1;
  const page = Number(raw);
  return page < 1 ? 1 : Math.min(page, MAX_PAGE);
}

/**
 * Nomor halaman yang ditampilkan: selalu halaman pertama, terakhir, dan sekitar halaman aktif;
 * celah lebih dari satu halaman diganti "…", celah tepat satu halaman diisi nomornya.
 */
export function pageNumbers(current: number, totalPages: number): (number | "…")[] {
  // Sampai 7 halaman semuanya ditampilkan; memotongnya dengan "…" tidak menghemat tempat.
  if (totalPages <= 7) return Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);
  const wanted = new Set(
    [1, totalPages, current - 1, current, current + 1].filter((page) => page >= 1 && page <= totalPages),
  );
  const sorted = [...wanted].sort((a, b) => a - b);
  const result: (number | "…")[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous === 2) result.push(previous + 1);
    else if (previous && page - previous > 2) result.push("…");
    result.push(page);
    previous = page;
  }
  return result;
}
