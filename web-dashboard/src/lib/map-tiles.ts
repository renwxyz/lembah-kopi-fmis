/**
 * Pengaturan lapisan peta satelit (Esri World Imagery) yang dipakai semua peta dashboard.
 *
 * Esri hanya punya citra asli sampai zoom 18 di area Desa Glodogan. Pada zoom 19 server
 * mengirim gambar abu-abu bertulis "Map data not yet available". Dicek 21 Nov 2026 di dua titik
 * (Lembah Glodogan di Banyumas dan lokasi lahan lama di Temanggung), masing-masing 25 tile:
 * zoom 19 dan 20 kosong semua, zoom 17 dan 18 tidak ada yang kosong.
 *
 * Karena itu SATELLITE_MAX_NATIVE_ZOOM = 18. Leaflet tidak minta tile di atas zoom 18,
 * melainkan memperbesar tile zoom 18 sampai MAP_MAX_ZOOM. Peta tetap bisa di-zoom lebih dekat,
 * hanya tampilannya sedikit lebih buram (bukan tulisan abu-abu).
 */
export const SATELLITE_TILE_URL =
  "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export const SATELLITE_ATTRIBUTION =
  "Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community";

/** Zoom tertinggi yang punya citra asli. Jangan dinaikkan tanpa mengecek ulang ke server Esri. */
export const SATELLITE_MAX_NATIVE_ZOOM = 18;

/** Zoom tertinggi yang boleh dipakai pengguna (tile zoom 18 diperbesar). */
export const MAP_MAX_ZOOM = 22;
