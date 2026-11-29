import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LANDMARK_CATEGORIES,
  LABEL_MIN_ZOOM,
  categoryInfo,
  escapeHtml,
  formatCoordinate,
  googleDirectionsUrl,
  googleMapsUrl,
  isOsmLandmark,
  osmObjectUrl,
  OSM_ATTRIBUTION,
  PIN_MIN_ZOOM,
  pinGeometry,
  pinHtml,
  shouldShowLabel,
  shouldShowPin,
} from "./landmark-pins.ts";

test("pin OSM: dikenali dari id dan tautan menuju objek asalnya", () => {
  assert.equal(isOsmLandmark("PTK-OSM-n10800099638"), true);
  assert.equal(isOsmLandmark("PTK-LEMBAH-KOPI"), false);
  assert.equal(isOsmLandmark("PTK-20261121-AB12"), false);
  assert.equal(isOsmLandmark("PTK-OSM-x123"), false, "jenis objek tidak dikenal");
  assert.equal(isOsmLandmark("PTK-OSM-n12abc"), false, "nomor harus angka");
  assert.equal(osmObjectUrl("PTK-OSM-n10800099638"), "https://www.openstreetmap.org/node/10800099638");
  assert.equal(osmObjectUrl("PTK-OSM-w851054994"), "https://www.openstreetmap.org/way/851054994");
  assert.equal(osmObjectUrl("PTK-OSM-r42"), "https://www.openstreetmap.org/relation/42");
  assert.equal(osmObjectUrl("PTK-LEMBAH-KOPI"), null);
  assert.ok(OSM_ATTRIBUTION.includes("OpenStreetMap") && OSM_ATTRIBUTION.includes("openstreetmap.org/copyright"));
});

test("escapeHtml: semua karakter berbahaya diganti", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert('x')"> & Co`), "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp; Co");
});

test("pinHtml: nama berisi HTML tidak pernah menjadi elemen", () => {
  const html = pinHtml(`<script>alert(1)</script>`, "LAINNYA", true);
  assert.ok(!html.includes("<script"), "tag script lolos");
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("pinHtml: label hanya ada bila diminta, dan pin utama berlabel besar", () => {
  assert.ok(!pinHtml("Masjid", "IBADAH", false).includes("lk-label"));
  assert.ok(pinHtml("Masjid", "IBADAH", true).includes('class="lk-label"'));
  assert.ok(pinHtml("Lembah Kopi", "UTAMA", true).includes("lk-label--main"));
});

test("pinHtml: warna pin mengikuti kategori dan kategori asing jatuh ke Lainnya", () => {
  assert.ok(pinHtml("A", "IBADAH", false).includes(categoryInfo("IBADAH").color));
  assert.equal(categoryInfo("TIDAK-ADA").id, "LAINNYA");
  assert.equal(categoryInfo(null).id, "LAINNYA");
});

test("kategori: id unik dan sama dengan yang diterima backend", () => {
  const ids = LANDMARK_CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), ["DESA", "IBADAH", "JALAN", "KESEHATAN", "LAINNYA", "PEMERINTAHAN", "PENDIDIKAN", "UTAMA"]);
  assert.equal(new Set(LANDMARK_CATEGORIES.map((c) => c.color)).size, ids.length, "warna kategori harus berbeda");
});

test("label: pin utama selalu berlabel, lainnya mulai zoom batas", () => {
  assert.equal(shouldShowLabel("UTAMA", 3), true);
  assert.equal(shouldShowLabel("IBADAH", LABEL_MIN_ZOOM - 1), false);
  assert.equal(shouldShowLabel("IBADAH", LABEL_MIN_ZOOM), true);
});

test("pin: pin utama selalu tampil, lainnya mulai zoom batas (sebelum label)", () => {
  assert.equal(shouldShowPin("UTAMA", 3), true);
  assert.equal(shouldShowPin("DESA", PIN_MIN_ZOOM - 1), false);
  assert.equal(shouldShowPin("DESA", PIN_MIN_ZOOM), true);
  assert.ok(PIN_MIN_ZOOM < LABEL_MIN_ZOOM, "pin harus muncul lebih dulu dari labelnya");
});

test("pin utama lebih besar dari pin biasa", () => {
  assert.ok(pinGeometry("UTAMA").height > pinGeometry("IBADAH").height);
});

test("tautan Google Maps memakai lintang,bujur dan tidak tertukar", () => {
  assert.equal(googleMapsUrl(-7.352097, 109.102287), "https://www.google.com/maps/search/?api=1&query=-7.352097,109.102287");
  assert.equal(googleDirectionsUrl(-7.352097, 109.102287), "https://www.google.com/maps/dir/?api=1&destination=-7.352097,109.102287");
  assert.equal(formatCoordinate(-7.352097494, 109.102286880), "-7.35210, 109.10229");
});
