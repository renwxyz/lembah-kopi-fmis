import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LEGENDS,
  SPREAD_RADIUS_M,
  computeSpreadRisks,
  daysSince,
  evaluateFertilization,
  evaluateLand,
  evaluatePest,
  evaluateSoil,
  polygonDistanceM,
  soilPhCategory,
} from "./map-layers.ts";
import type { DashboardMapLand } from "./types.ts";

const NOW = new Date("2026-11-21T00:00:00Z");

function isoDaysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 86_400_000).toISOString();
}

/** Persegi sisi ~110 m di sekitar lat -7,35; offsetLng menggeser ke timur (derajat). */
function square(offsetLng: number): number[][][] {
  const west = 109.1 + offsetLng;
  const east = west + 0.001;
  return [
    [
      [west, -7.35],
      [east, -7.35],
      [east, -7.351],
      [west, -7.351],
      [west, -7.35],
    ],
  ];
}

function makeLand(id: string, overrides: Partial<DashboardMapLand> = {}): DashboardMapLand {
  return {
    id_lahan: id,
    nama_petak: `Petak ${id}`,
    id_petani: "P1",
    nama_petani: "Petani Uji",
    dusun: "Dusun Uji",
    total_pohon: 100,
    hama_aktif: [],
    jumlah_hama_aktif: 0,
    ...overrides,
  };
}

function pest(severity: string, name = "Penggerek Buah Kopi") {
  return {
    id_insiden: "INS-1",
    jenis_hama_penyakit: name,
    tingkat_serangan: severity,
    status_penanganan: "TERDETEKSI",
    tanggal_ditemukan: isoDaysAgo(3),
  };
}

test("hama: lahan tanpa serangan aktif dan tanpa risiko berwarna hijau", () => {
  const result = evaluatePest(makeLand("A"), null);
  assert.equal(result.key, "aman");
  assert.equal(result.dashed, false);
});

test("hama: warna mengikuti serangan terparah", () => {
  const land = makeLand("A", {
    hama_aktif: [pest("RINGAN"), pest("BERAT"), pest("SEDANG")],
    jumlah_hama_aktif: 3,
  });
  assert.equal(evaluatePest(land, null).key, "berat");
  assert.equal(evaluatePest(makeLand("B", { hama_aktif: [pest("SEDANG")], jumlah_hama_aktif: 1 }), null).key, "sedang");
  assert.equal(evaluatePest(makeLand("C", { hama_aktif: [pest("RINGAN")], jumlah_hama_aktif: 1 }), null).key, "ringan");
});

test("hama: serangan nyata mengalahkan status berisiko, dan berisiko bergaris putus", () => {
  const risk = { sourceId: "X", sourceName: "X", pest: "PBKo", distanceM: 50 };
  const infected = makeLand("A", { hama_aktif: [pest("RINGAN")], jumlah_hama_aktif: 1 });
  assert.equal(evaluatePest(infected, risk).key, "ringan");
  const exposed = evaluatePest(makeLand("B"), risk);
  assert.equal(exposed.key, "berisiko");
  assert.equal(exposed.dashed, true);
});

test("hama: jumlah aktif > 0 walau rincian kosong tetap dianggap terserang", () => {
  const land = makeLand("A", { hama_aktif: [], jumlah_hama_aktif: 2 });
  assert.equal(evaluatePest(land, null).key, "ringan");
});

test("pemupukan: batas hari 0, 90, 91, 180, 181 dan belum ada catatan", () => {
  const withDays = (days: number) =>
    makeLand("A", { pemupukan_terakhir: { tanggal_aplikasi: isoDaysAgo(days), jenis_pupuk: "NPK", dosis_kg: 10 } });
  assert.equal(evaluateFertilization(withDays(0), NOW).key, "segar");
  assert.equal(evaluateFertilization(withDays(90), NOW).key, "segar");
  assert.equal(evaluateFertilization(withDays(91), NOW).key, "sedang");
  assert.equal(evaluateFertilization(withDays(180), NOW).key, "sedang");
  assert.equal(evaluateFertilization(withDays(181), NOW).key, "lama");
  assert.equal(evaluateFertilization(makeLand("B"), NOW).key, "belum");
});

test("pemupukan: tanggal di masa depan atau rusak tidak membuat hitungan negatif", () => {
  assert.equal(daysSince(isoDaysAgo(-5), NOW), 0);
  assert.equal(daysSince("bukan-tanggal", NOW), null);
  assert.equal(daysSince(null, NOW), null);
});

test("tanah: batas pH 4,9 / 5,0 / 5,4 / 5,5 / 6,5 / 6,6 dan tanpa data", () => {
  assert.equal(soilPhCategory(4.9), "asam");
  assert.equal(soilPhCategory(5.0), "agak-asam");
  assert.equal(soilPhCategory(5.4), "agak-asam");
  assert.equal(soilPhCategory(5.5), "ideal");
  assert.equal(soilPhCategory(6.5), "ideal");
  assert.equal(soilPhCategory(6.6), "tinggi");
  assert.equal(soilPhCategory(null), null);
  assert.equal(soilPhCategory(undefined), null);
});

test("tanah: ada pengukuran tapi tanpa pH dianggap belum diukur", () => {
  const noPh = makeLand("A", { tanah_terakhir: { tanggal_ukur: isoDaysAgo(2), ph_tanah: null, kelembapan: 60 } });
  assert.equal(evaluateSoil(noPh).key, "belum");
  const ideal = makeLand("B", { tanah_terakhir: { tanggal_ukur: isoDaysAgo(2), ph_tanah: 6.0 } });
  assert.equal(evaluateSoil(ideal).key, "ideal");
});

test("setiap kategori hasil evaluasi ada di legenda mode yang sama", () => {
  const land = makeLand("A", {
    hama_aktif: [pest("BERAT")],
    jumlah_hama_aktif: 1,
    pemupukan_terakhir: { tanggal_aplikasi: isoDaysAgo(100), jenis_pupuk: "NPK", dosis_kg: 5 },
    tanah_terakhir: { tanggal_ukur: isoDaysAgo(2), ph_tanah: 5.2 },
  });
  for (const layer of ["ringkasan", "hama", "pemupukan", "tanah"] as const) {
    const result = evaluateLand(layer, land, { now: NOW, spreadRisk: null });
    const entry = LEGENDS[layer].find((item) => item.key === result.key);
    assert.ok(entry, `${layer}: kategori ${result.key} tidak ada di legenda`);
    assert.equal(entry.color, result.color);
  }
});

test("jarak poligon: dua persegi berjarak ~110 m", () => {
  const a = square(0)[0];
  const b = square(0.002)[0]; // celah 0,001 derajat bujur
  const distance = polygonDistanceM(a, b);
  assert.ok(Math.abs(distance - 110.4) < 1.5, `jarak ${distance}`);
  assert.ok(Math.abs(polygonDistanceM(b, a) - distance) < 1e-6, "jarak harus simetris");
});

test("jarak poligon: tepi yang bersilangan berjarak 0", () => {
  const a = square(0)[0];
  const b = square(0.0005)[0]; // saling menimpa separuh
  assert.equal(polygonDistanceM(a, b), 0);
});

test("risiko tertular: hanya lahan bersih dalam radius dari lahan terserang", () => {
  const source = makeLand("SUMBER", {
    nama_petak: "Sumber",
    hama_aktif: [pest("SEDANG", "Karat Daun")],
    jumlah_hama_aktif: 1,
    polygon_geom: { type: "Polygon", coordinates: square(0) },
  });
  const near = makeLand("DEKAT", { polygon_geom: { type: "Polygon", coordinates: square(0.002) } }); // ~110 m
  const far = makeLand("JAUH", { polygon_geom: { type: "Polygon", coordinates: square(0.006) } }); // ~440 m
  const noPolygon = makeLand("TANPA-POLIGON");
  const alsoInfected = makeLand("TERSERANG", {
    hama_aktif: [pest("RINGAN")],
    jumlah_hama_aktif: 1,
    polygon_geom: { type: "Polygon", coordinates: square(-0.004) }, // ~330 m di barat sumber, jauh dari DEKAT
  });

  const risks = computeSpreadRisks([source, near, far, noPolygon, alsoInfected]);
  assert.deepEqual([...risks.keys()], ["DEKAT"]);
  const risk = risks.get("DEKAT");
  assert.equal(risk?.sourceId, "SUMBER");
  assert.equal(risk?.sourceName, "Sumber");
  assert.equal(risk?.pest, "Karat Daun");
  assert.ok((risk?.distanceM ?? 0) < SPREAD_RADIUS_M);
});

test("risiko tertular: radius diperhatikan dan sumber terdekat yang dipilih", () => {
  const polygon = (offset: number) => ({ type: "Polygon" as const, coordinates: square(offset) });
  const sourceNear = makeLand("S-DEKAT", { hama_aktif: [pest("RINGAN", "Hama A")], jumlah_hama_aktif: 1, polygon_geom: polygon(0) });
  const sourceFar = makeLand("S-JAUH", { hama_aktif: [pest("BERAT", "Hama B")], jumlah_hama_aktif: 1, polygon_geom: polygon(0.004) });
  const target = makeLand("TARGET", { polygon_geom: polygon(0.002) }); // ~110 m dari keduanya

  assert.equal(computeSpreadRisks([sourceNear, target], 100).size, 0, "radius 100 m terlalu kecil");
  assert.equal(computeSpreadRisks([sourceNear, target], 120).size, 1);

  const shifted = makeLand("TARGET", { polygon_geom: polygon(0.0015) }); // lebih dekat ke sumber pertama
  const risks = computeSpreadRisks([sourceFar, sourceNear, shifted], 300);
  assert.equal(risks.get("TARGET")?.sourceId, "S-DEKAT");
});
