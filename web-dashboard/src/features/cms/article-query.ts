/**
 * Opsi query detail artikel untuk editor. Editor mengisi form sekali dari data yang dimuat, jadi
 * data harus selalu segar dari server: tanpa cache (QueryProvider memakai staleTime 5 menit, yang
 * bisa membuka versi lama dan menimpa hasil simpan admin lain) dan tanpa refetch di latar saat
 * editor terbuka (hasilnya diabaikan, sedangkan galatnya tidak boleh mengganti form yang sedang diisi).
 */
export const ARTICLE_DETAIL_QUERY_OPTIONS = {
  staleTime: 0,
  gcTime: 0,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
} as const;
