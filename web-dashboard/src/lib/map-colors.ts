/**
 * Warna peta Leaflet. Atribut SVG milik Leaflet tidak bisa membaca CSS variable,
 * jadi nilai token DESIGN.md bagian 3.1 dan 7.2 disalin di sini. Ubah di sini bila token berubah.
 */
export const MAP_COLORS = {
  /** token primary */
  primary: "#51613A",
  /** token coffee-900, untuk poligon terpilih */
  selected: "#2A1810",
  /** token primary-tint */
  tint: "#EEF1E6",
  /** token surface */
  surface: "#FFFFFF",
  /** token text-muted, untuk lahan tetangga */
  neighbor: "#6B5F58",
} as const;

/**
 * Warna status untuk lapisan highlight di peta ringkasan (hama, pemupukan, tanah).
 * Dipilih agar tiap warna tetap bisa dibedakan di atas citra satelit hijau.
 * Warna bukan satu-satunya penanda: legenda dan tooltip selalu memuat teks status.
 */
export const MAP_STATUS_COLORS = {
  /** token success */
  good: "#2E7D4F",
  caution: "#D9A21B",
  warning: "#E07B1F",
  /** token danger */
  danger: "#B42318",
  /** risiko penularan hama */
  risk: "#7B5EA7",
  info: "#2F6FB5",
  /** belum ada data */
  none: "#8A817C",
  /** token primary, tampilan Ringkasan */
  neutral: "#51613A",
} as const;
