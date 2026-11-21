/**
 * Bagian murni dari fitur titik patokan: kategori, HTML pin di peta, dan tautan Google Maps.
 * Tanpa React/Leaflet supaya bisa diuji langsung (npm test).
 */

export type LandmarkCategory =
  | "UTAMA"
  | "DESA"
  | "IBADAH"
  | "PENDIDIKAN"
  | "PEMERINTAHAN"
  | "KESEHATAN"
  | "JALAN"
  | "LAINNYA";

export interface LandmarkCategoryInfo {
  id: LandmarkCategory;
  label: string;
  /** Warna pin. Dipilih saling berbeda dan tetap terlihat di atas citra satelit hijau. */
  color: string;
}

export const LANDMARK_CATEGORIES: LandmarkCategoryInfo[] = [
  { id: "UTAMA", label: "Lembah Kopi", color: "#D93025" },
  { id: "DESA", label: "Desa / Dusun", color: "#7E57C2" },
  { id: "IBADAH", label: "Tempat Ibadah", color: "#00897B" },
  { id: "PENDIDIKAN", label: "Sekolah / Pendidikan", color: "#F9A825" },
  { id: "PEMERINTAHAN", label: "Kantor Pemerintahan", color: "#1A73E8" },
  { id: "KESEHATAN", label: "Fasilitas Kesehatan", color: "#E91E63" },
  { id: "JALAN", label: "Jalan / Jembatan", color: "#5F6368" },
  { id: "LAINNYA", label: "Lainnya", color: "#FB8C00" },
];

const FALLBACK = LANDMARK_CATEGORIES[LANDMARK_CATEGORIES.length - 1];

export function categoryInfo(id: string | null | undefined): LandmarkCategoryInfo {
  return LANDMARK_CATEGORIES.find((category) => category.id === id) ?? FALLBACK;
}

/**
 * Pin hasil impor dari OpenStreetMap (migrasi 000008) memakai id "PTK-OSM-<n|w|r><nomor objek>".
 * Lisensi ODbL mewajibkan sumbernya disebut selama pin ini tampil di peta.
 */
const OSM_ID_PATTERN = /^PTK-OSM-([nwr])(\d+)$/;
const OSM_OBJECT_TYPES: Record<string, string> = { n: "node", w: "way", r: "relation" };

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export function isOsmLandmark(id: string): boolean {
  return OSM_ID_PATTERN.test(id);
}

/** Tautan ke objek asal di openstreetmap.org (untuk memperbaiki data di sumbernya); null bila bukan pin OSM. */
export function osmObjectUrl(id: string): string | null {
  const match = OSM_ID_PATTERN.exec(id);
  return match ? `https://www.openstreetmap.org/${OSM_OBJECT_TYPES[match[1]]}/${match[2]}` : null;
}

/**
 * Pin selain pin utama baru tampil mulai zoom ini. Di zoom jauh puluhan pin menumpuk dan
 * menutupi peta (dicek di zoom 13 dengan 47 pin OpenStreetMap); pin utama selalu tampil.
 */
export const PIN_MIN_ZOOM = 14;

export function shouldShowPin(category: string, zoom: number): boolean {
  return category === "UTAMA" || zoom >= PIN_MIN_ZOOM;
}

/** Label pin selain pin utama baru tampil mulai zoom ini, agar peta tidak penuh tulisan. */
export const LABEL_MIN_ZOOM = 15;

export function shouldShowLabel(category: string, zoom: number): boolean {
  return category === "UTAMA" || zoom >= LABEL_MIN_ZOOM;
}

/** Nama pin diketik pengguna dan ditulis sebagai HTML ke peta, jadi wajib di-escape. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PinGeometry {
  width: number;
  height: number;
}

export function pinGeometry(category: string): PinGeometry {
  return category === "UTAMA" ? { width: 36, height: 47 } : { width: 26, height: 34 };
}

/** HTML ikon pin (tetesan air + titik/biji kopi) dan label nama di sisi kanan, mirip Google Maps. */
export function pinHtml(name: string, category: string, showLabel: boolean): string {
  const main = category === "UTAMA";
  const { color } = categoryInfo(category);
  const { width, height } = pinGeometry(category);

  const glyph = main
    ? `<circle cx="14" cy="13.5" r="7" fill="#fff"/>` +
      `<ellipse cx="14" cy="13.5" rx="3.1" ry="4.4" fill="${color}" transform="rotate(35 14 13.5)"/>` +
      `<path d="M12.6 10.4c1.7 1.2 1.7 4.7 2.9 6" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/>`
    : `<circle cx="14" cy="13.5" r="4.8" fill="#fff"/>`;

  const svg =
    `<svg width="${width}" height="${height}" viewBox="0 0 28 36" aria-hidden="true" focusable="false">` +
    `<path d="M14 1C6.6 1 1 6.8 1 13.6 1 22.9 14 35 14 35s13-12.1 13-21.4C27 6.8 21.4 1 14 1z" fill="${color}" stroke="#fff" stroke-width="1.6"/>` +
    glyph +
    `</svg>`;

  const label = showLabel
    ? `<span class="lk-label${main ? " lk-label--main" : ""}" style="top:${Math.round(height * 0.36)}px">${escapeHtml(name)}</span>`
    : "";

  return svg + label;
}

export function googleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

export function googleDirectionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

/** Koordinat untuk ditampilkan: 5 desimal (sekitar 1 meter). */
export function formatCoordinate(latitude: number, longitude: number): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}
