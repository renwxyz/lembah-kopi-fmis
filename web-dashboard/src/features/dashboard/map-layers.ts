/**
 * Logika murni lapisan highlight peta ringkasan: menentukan warna dan status tiap lahan untuk
 * mode Hama, Pemupukan, dan Tanah, serta memperkirakan lahan yang berisiko tertular hama.
 * Sengaja tanpa React/Leaflet supaya bisa diuji langsung (npm test).
 *
 * Semua ambang di bawah adalah ASUMSI AWAL yang bisa diubah di satu tempat. Konfirmasikan angkanya
 * dengan pendamping agronomi sebelum dijadikan acuan keputusan lapangan.
 */
import { MAP_STATUS_COLORS as COLOR } from "../../lib/map-colors.ts";
import type { DashboardMapLand } from "./types.ts";

export type MapLayerId = "ringkasan" | "hama" | "pemupukan" | "tanah";

export interface LandEvaluation {
  /** Kunci kategori, dipakai untuk mencocokkan legenda dan menghitung jumlah lahan. */
  key: string;
  label: string;
  color: string;
  /** Garis putus-putus, dipakai untuk status "berisiko" yang bukan kejadian nyata. */
  dashed: boolean;
}

export interface LegendItem {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

/** Jarak antartepi lahan (meter) yang dianggap berisiko tertular dari lahan yang terserang aktif. */
export const SPREAD_RADIUS_M = 200;
/** Pemupukan dianggap "segar" bila dilakukan paling lama sekian hari lalu. */
export const FERTILIZATION_FRESH_DAYS = 90;
/** Pemupukan dianggap "lama" bila lebih dari sekian hari lalu. */
export const FERTILIZATION_STALE_DAYS = 180;
/** Rentang pH ideal untuk kopi (acuan umum). Di bawah ACID_BELOW dianggap terlalu asam. */
export const SOIL_PH_ACID_BELOW = 5.0;
export const SOIL_PH_IDEAL_MIN = 5.5;
export const SOIL_PH_IDEAL_MAX = 6.5;

const DAY_MS = 86_400_000;

// ---------- Legenda ----------

/** Angka pH dengan koma desimal, mis. 5,5. */
const ph = (value: number) => value.toFixed(1).replace(".", ",");

export const LEGENDS: Record<MapLayerId, LegendItem[]> = {
  ringkasan: [{ key: "semua", label: "Lahan terdata", color: COLOR.neutral }],
  hama: [
    { key: "berat", label: "Serangan berat", color: COLOR.danger },
    { key: "sedang", label: "Serangan sedang", color: COLOR.warning },
    { key: "ringan", label: "Serangan ringan", color: COLOR.caution },
    {
      key: "berisiko",
      label: `Berisiko tertular (≤ ${SPREAD_RADIUS_M} m)`,
      color: COLOR.risk,
      dashed: true,
    },
    { key: "aman", label: "Tidak ada serangan aktif", color: COLOR.good },
  ],
  pemupukan: [
    { key: "segar", label: `Dipupuk ≤ ${FERTILIZATION_FRESH_DAYS} hari lalu`, color: COLOR.good },
    {
      key: "sedang",
      label: `${FERTILIZATION_FRESH_DAYS + 1}–${FERTILIZATION_STALE_DAYS} hari lalu`,
      color: COLOR.caution,
    },
    { key: "lama", label: `> ${FERTILIZATION_STALE_DAYS} hari lalu`, color: COLOR.warning },
    { key: "belum", label: "Belum ada catatan", color: COLOR.none },
  ],
  tanah: [
    { key: "asam", label: `pH < ${ph(SOIL_PH_ACID_BELOW)}`, color: COLOR.warning },
    { key: "agak-asam", label: `pH ${ph(SOIL_PH_ACID_BELOW)}–${ph(SOIL_PH_IDEAL_MIN - 0.1)}`, color: COLOR.caution },
    { key: "ideal", label: `pH ${ph(SOIL_PH_IDEAL_MIN)}–${ph(SOIL_PH_IDEAL_MAX)} (ideal)`, color: COLOR.good },
    { key: "tinggi", label: `pH > ${ph(SOIL_PH_IDEAL_MAX)}`, color: COLOR.info },
    { key: "belum", label: "Belum diukur", color: COLOR.none },
  ],
};

function fromLegend(layer: MapLayerId, key: string): LandEvaluation {
  const item = LEGENDS[layer].find((entry) => entry.key === key);
  if (!item) throw new Error(`Kategori legenda tidak dikenal: ${layer}/${key}`);
  return { key: item.key, label: item.label, color: item.color, dashed: item.dashed === true };
}

// ---------- Penilaian per lahan ----------

/** Selisih hari (bulat ke bawah) dari ISO date sampai sekarang; null bila tanggal tidak valid. */
export function daysSince(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now.getTime() - time) / DAY_MS));
}

const SEVERITY_RANK: Record<string, number> = { RINGAN: 1, SEDANG: 2, BERAT: 3 };

export function worstSeverity(land: DashboardMapLand): "berat" | "sedang" | "ringan" | null {
  const pests = land.hama_aktif ?? [];
  if (pests.length === 0 && (land.jumlah_hama_aktif ?? 0) === 0) return null;
  const rank = pests.reduce((max, pest) => Math.max(max, SEVERITY_RANK[pest.tingkat_serangan] ?? 1), 1);
  return rank >= 3 ? "berat" : rank === 2 ? "sedang" : "ringan";
}

export function evaluatePest(land: DashboardMapLand, risk: SpreadRisk | null): LandEvaluation {
  const severity = worstSeverity(land);
  if (severity) return fromLegend("hama", severity);
  return fromLegend("hama", risk ? "berisiko" : "aman");
}

export function evaluateFertilization(land: DashboardMapLand, now: Date): LandEvaluation {
  const days = daysSince(land.pemupukan_terakhir?.tanggal_aplikasi, now);
  if (days === null) return fromLegend("pemupukan", "belum");
  if (days <= FERTILIZATION_FRESH_DAYS) return fromLegend("pemupukan", "segar");
  if (days <= FERTILIZATION_STALE_DAYS) return fromLegend("pemupukan", "sedang");
  return fromLegend("pemupukan", "lama");
}

/** Kategori pH tanah; null bila belum ada angka. pH diukur 1 desimal sehingga 5,4 < 5,5 tegas. */
export function soilPhCategory(ph: number | null | undefined): "asam" | "agak-asam" | "ideal" | "tinggi" | null {
  if (ph === null || ph === undefined || Number.isNaN(ph)) return null;
  if (ph < SOIL_PH_ACID_BELOW) return "asam";
  if (ph < SOIL_PH_IDEAL_MIN) return "agak-asam";
  if (ph <= SOIL_PH_IDEAL_MAX) return "ideal";
  return "tinggi";
}

export function evaluateSoil(land: DashboardMapLand): LandEvaluation {
  return fromLegend("tanah", soilPhCategory(land.tanah_terakhir?.ph_tanah) ?? "belum");
}

export interface EvaluationContext {
  now: Date;
  spreadRisk: SpreadRisk | null;
}

export function evaluateLand(layer: MapLayerId, land: DashboardMapLand, ctx: EvaluationContext): LandEvaluation {
  switch (layer) {
    case "hama":
      return evaluatePest(land, ctx.spreadRisk);
    case "pemupukan":
      return evaluateFertilization(land, ctx.now);
    case "tanah":
      return evaluateSoil(land);
    default:
      return fromLegend("ringkasan", "semua");
  }
}

// ---------- Risiko penularan hama ----------

export interface SpreadRisk {
  sourceId: string;
  sourceName: string;
  /** Hama/penyakit terparah di lahan sumber. */
  pest: string;
  distanceM: number;
}

type Point = [number, number]; // [x, y] dalam meter

type Ring = number[][]; // [lng, lat]

const M_PER_DEG_LAT = 110_574;
const M_PER_DEG_LNG_EQUATOR = 111_320;

function outerRing(land: DashboardMapLand): Ring | null {
  const ring = land.polygon_geom?.coordinates?.[0];
  return ring && ring.length >= 3 ? ring : null;
}

function project(ring: Ring, lat0: number, lng0: number): Point[] {
  const cos = Math.cos((lat0 * Math.PI) / 180);
  return ring.map(([lng, lat]) => [(lng - lng0) * M_PER_DEG_LNG_EQUATOR * cos, (lat - lat0) * M_PER_DEG_LAT]);
}

function pointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function cross(o: Point, a: Point, b: Point): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Jarak terdekat (meter) antara tepi dua poligon; 0 bila bersilangan. Ring dalam [lng, lat]. */
export function polygonDistanceM(ringA: Ring, ringB: Ring): number {
  const [lng0, lat0] = ringA[0];
  const a = project(ringA, lat0, lng0);
  const b = project(ringB, lat0, lng0);
  let best = Infinity;
  for (let i = 0; i < a.length - 1; i++) {
    for (let j = 0; j < b.length - 1; j++) {
      if (segmentsIntersect(a[i], a[i + 1], b[j], b[j + 1])) return 0;
    }
  }
  for (const p of a) for (let j = 0; j < b.length - 1; j++) best = Math.min(best, pointToSegment(p, b[j], b[j + 1]));
  for (const p of b) for (let i = 0; i < a.length - 1; i++) best = Math.min(best, pointToSegment(p, a[i], a[i + 1]));
  return best;
}

/**
 * Lahan tanpa serangan aktif yang tepinya berada dalam radiusM dari lahan yang terserang aktif.
 * Ini perkiraan berbasis jarak, bukan model penyebaran hama: arah angin, kontur, dan jenis hama
 * tidak diperhitungkan. Mengembalikan sumber terdekat untuk tiap lahan berisiko.
 */
export function computeSpreadRisks(lands: DashboardMapLand[], radiusM: number = SPREAD_RADIUS_M): Map<string, SpreadRisk> {
  const risks = new Map<string, SpreadRisk>();
  const sources = lands.filter((land) => worstSeverity(land) !== null && outerRing(land));
  for (const land of lands) {
    const ring = outerRing(land);
    if (!ring || worstSeverity(land) !== null) continue;
    for (const source of sources) {
      const distance = polygonDistanceM(ring, outerRing(source) as Ring);
      if (distance > radiusM) continue;
      const known = risks.get(land.id_lahan);
      if (known && known.distanceM <= distance) continue;
      risks.set(land.id_lahan, {
        sourceId: source.id_lahan,
        sourceName: source.nama_petak,
        pest: source.hama_aktif?.[0]?.jenis_hama_penyakit ?? "hama/penyakit",
        distanceM: distance,
      });
    }
  }
  return risks;
}
