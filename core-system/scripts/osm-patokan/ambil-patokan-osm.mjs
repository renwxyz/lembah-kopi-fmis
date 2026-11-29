#!/usr/bin/env node
/**
 * Mengambil tempat bernama di sekitar Lembah Kopi dari OpenStreetMap (lewat Overpass API),
 * menyaringnya menjadi titik patokan, lalu menulis SQL untuk tabel `titik_patokan`.
 *
 * Kenapa OpenStreetMap, bukan Google Maps: data tempat Google (Places) tidak boleh disalin
 * ke database sendiri atau ditampilkan di peta selain milik Google. Data OpenStreetMap boleh
 * dipakai gratis (lisensi ODbL) asalkan sumbernya disebut: "(c) OpenStreetMap contributors".
 *
 * Pemakaian (butuh Node 18+, tidak ada dependensi):
 *   node ambil-patokan-osm.mjs --out=../../migrations/000008_add_patokan_osm.up.sql
 *   node ambil-patokan-osm.mjs --input=respons-overpass.json --out=...   (pakai hasil unduhan lama)
 *   --radius=6000   radius pencarian dalam meter (bawaan 6000)
 *
 * Aturan penyaringan ada di fungsi classify() dan KEEP_WITHIN_M di bawah. Setelah diubah,
 * jalankan ulang lalu periksa hasil SQL-nya sebelum dipakai.
 */
import fs from "node:fs";
import path from "node:path";

// Lokasi Lembah Kopi (sama dengan pin utama PTK-LEMBAH-KOPI di migrasi 000007).
const CENTER = { lat: -7.352097494360444, lon: 109.10228688039307 };

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, "").split("=");
    return [key, rest.length ? rest.join("=") : true];
  }),
);
const RADIUS_M = Number(args.radius ?? 6000);

/** Dusun hanya dipakai bila dekat; desa sampai 5 km; fasilitas umum sampai radius penuh. */
const KEEP_WITHIN_M = { hamlet: 3000, village: 5000, other: RADIUS_M };

/** Nama terlalu umum untuk dijadikan patokan ("Krajan" artinya pusat desa, ada di banyak desa). */
const GENERIC_NAMES = new Set(["krajan", "tengah", "lor", "kidul", "wetan", "kulon"]);

/** Dikecualikan dengan sengaja: id OpenStreetMap -> alasan. */
const EXCLUDE = new Map([
  ["w1093260632", "Musala At-Taqwa Karenglo: salah eja (Karanglo) dan sudah ada Masjid At-Taqwa Karanglo di desa yang sama"],
]);

const ENDPOINTS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

function overpassQuery() {
  const around = `around:${RADIUS_M},${CENTER.lat},${CENTER.lon}`;
  const named = (filter) => `  nwr(${around})["name"]${filter};`;
  return [
    "[out:json][timeout:90];",
    "(",
    named(`["place"~"^(town|village|hamlet)$"]`),
    named(`["amenity"~"^(place_of_worship|school|college|university|police|townhall|clinic|hospital|doctors|pharmacy)$"]`),
    named(`["building"~"^(mosque|church|school|college|university|government|administrative|civic|train_station|hospital|clinic)$"]`),
    named(`["office"="government"]`),
    named(`["healthcare"]`),
    named(`["natural"~"^(peak|volcano)$"]`),
    named(`["tourism"~"^(viewpoint|attraction)$"]`),
    named(`["leisure"="pitch"]`),
    named(`["railway"~"^(station|halt)$"]`),
    ");",
    "out center tags;",
  ].join("\n");
}

async function download() {
  const body = new URLSearchParams({ data: overpassQuery() });
  let lastError = "";
  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body,
        headers: { "User-Agent": "patokan-osm-script/1.0" },
        signal: AbortSignal.timeout(120_000),
      });
      if (response.ok) return { json: await response.json(), source: endpoint };
      lastError = `${endpoint} -> HTTP ${response.status}`;
    } catch (error) {
      lastError = `${endpoint} -> ${error.message}`;
    }
    console.error(`Gagal: ${lastError}, mencoba server berikutnya...`);
  }
  throw new Error(`Semua server Overpass gagal. Terakhir: ${lastError}`);
}

function distanceM(lat, lon) {
  const dy = (lat - CENTER.lat) * 111_320;
  const dx = (lon - CENTER.lon) * 111_320 * Math.cos((CENTER.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/** Nama yang seluruhnya huruf besar diubah ke huruf kapital di awal kata. */
function tidyName(raw) {
  const name = raw.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  if (name.length > 3 && name === name.toUpperCase() && /[A-Z]/.test(name)) {
    return name
      .toLowerCase()
      .replace(/(^|[\s(/-])([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase());
  }
  return name;
}

/** Menentukan kategori titik patokan dan keterangan singkat; null bila bukan patokan yang berguna. */
function classify(tags, name) {
  const lower = name.toLowerCase();

  if (tags.amenity === "place_of_worship" || ["mosque", "church"].includes(tags.building)) {
    const ket = /^(masjid|mesjid)\b/.test(lower) || tags.building === "mosque" ? "Masjid" : /^(musala|mushola|surau)\b/.test(lower) ? "Musala" : "Tempat ibadah";
    return { kategori: "IBADAH", ket, tier: "other" };
  }
  if (["school", "college", "university"].includes(tags.amenity) || ["school", "college", "university"].includes(tags.building)) {
    return { kategori: "PENDIDIKAN", ket: "Sekolah", tier: "other" };
  }
  if (["clinic", "hospital", "doctors", "pharmacy"].includes(tags.amenity) || tags.healthcare || ["hospital", "clinic"].includes(tags.building)) {
    return { kategori: "KESEHATAN", ket: "Fasilitas kesehatan", tier: "other" };
  }
  if (tags.amenity === "police") {
    return { kategori: "PEMERINTAHAN", ket: "Kantor polisi", tier: "other" };
  }
  // Banyak kantor desa/kecamatan di OSM hanya bertanda office=yes; kenali dari namanya.
  const governmentName = tags.office && /kecamatan|kelurahan|\bdesa\b|pemerintah/.test(lower);
  if (governmentName || tags.amenity === "townhall" || tags.office === "government" || ["government", "administrative", "civic"].includes(tags.building)) {
    const ket = /kecamatan/.test(lower) ? "Kantor kecamatan" : /desa|kelurahan/.test(lower) ? "Kantor desa" : "Kantor pemerintahan";
    return { kategori: "PEMERINTAHAN", ket, tier: "other" };
  }
  if (tags.railway === "station" || tags.railway === "halt" || tags.building === "train_station") {
    return { kategori: "LAINNYA", ket: "Stasiun kereta api", tier: "other" };
  }
  if (tags.natural === "peak" || tags.natural === "volcano") {
    return { kategori: "LAINNYA", ket: "Puncak / bukit", tier: "other" };
  }
  if (tags.tourism === "viewpoint" || tags.tourism === "attraction") {
    return { kategori: "LAINNYA", ket: "Objek wisata", tier: "other" };
  }
  if (tags.leisure === "pitch") {
    return { kategori: "LAINNYA", ket: "Lapangan olahraga", tier: "other" };
  }
  if (tags.place === "hamlet") return { kategori: "DESA", ket: "Dusun", tier: "hamlet" };
  if (tags.place === "village") return { kategori: "DESA", ket: "Desa", tier: "village" };
  if (tags.place === "town") return { kategori: "DESA", ket: "Kota kecil", tier: "village" };
  return null;
}

function curate(elements) {
  const candidates = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    if (!tags.name || lat == null || lon == null) continue;

    const osmId = `${element.type[0]}${element.id}`;
    if (EXCLUDE.has(osmId)) continue;

    let name = tidyName(tags.name);
    if (!name || name.length > 90 || GENERIC_NAMES.has(name.toLowerCase()) || /^(rt|rw)\s*\d/i.test(name)) continue;

    const kind = classify(tags, name);
    if (!kind) continue;
    if (kind.ket === "Masjid" && !/^(masjid|mesjid)\b/i.test(name)) name = `Masjid ${name}`;

    const meters = distanceM(lat, lon);
    if (meters > KEEP_WITHIN_M[kind.tier]) continue;

    candidates.push({ osmId, name, lat, lon, meters, ...kind });
  }

  // 1) Nama sama dan jenis sama: simpan yang terdekat dengan Lembah Kopi.
  candidates.sort((a, b) => a.meters - b.meters);
  const seenNames = new Set();
  const uniqueByName = candidates.filter((c) => {
    const key = `${c.kategori}|${c.name.toLowerCase()}`;
    if (seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });

  // 2) Dua titik berdekatan (<= 100 m), jenis sama, dan salah satu nama memuat nama lainnya
  //    ("Polsek" dan "Polsek Pekuncen"): simpan yang namanya lebih lengkap.
  const kept = [];
  for (const c of [...uniqueByName].sort((a, b) => b.name.length - a.name.length)) {
    const duplicate = kept.some((k) => {
      if (k.kategori !== c.kategori) return false;
      const near = Math.hypot((k.lat - c.lat) * 111_320, (k.lon - c.lon) * 111_320) <= 100;
      return near && k.name.toLowerCase().includes(c.name.toLowerCase());
    });
    if (!duplicate) kept.push(c);
  }

  const order = ["PEMERINTAHAN", "PENDIDIKAN", "IBADAH", "KESEHATAN", "DESA", "JALAN", "LAINNYA"];
  return kept.sort((a, b) => order.indexOf(a.kategori) - order.indexOf(b.kategori) || a.meters - b.meters);
}

const sqlText = (value) => `'${value.replace(/'/g, "''")}'`;

function toSql(rows, source, retrievedOn) {
  const counts = {};
  for (const row of rows) counts[row.kategori] = (counts[row.kategori] ?? 0) + 1;
  const summary = Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(", ");

  const values = rows
    .map((row, index) => {
      const last = index === rows.length - 1;
      const km = (row.meters / 1000).toFixed(1).replace(".", ",");
      return (
        `    (${sqlText(`PTK-OSM-${row.osmId}`)}, ${sqlText(row.name)}, ${sqlText(row.kategori)}, ` +
        `${row.lat.toFixed(6)}, ${row.lon.toFixed(6)}, ${sqlText(row.ket)})${last ? "" : ","} -- ~${km} km`
      );
    })
    .join("\n");

  return `-- Titik patokan dari OpenStreetMap di sekitar Lembah Kopi (radius ${RADIUS_M / 1000} km).
--
-- Dibuat oleh core-system/scripts/osm-patokan/ambil-patokan-osm.mjs pada ${retrievedOn}
-- (sumber data: ${source}).
-- Isi: ${rows.length} titik (${summary}).
--
-- Sumber dan lisensi: (c) OpenStreetMap contributors, lisensi ODbL
-- https://www.openstreetmap.org/copyright. Dashboard wajib menampilkan atribusi ini di peta
-- selama pin ini tampil.
--
-- Konvensi: id berawalan 'PTK-OSM-' diikuti jenis dan nomor objek OpenStreetMap
-- (n = node, w = way, r = relation), contoh PTK-OSM-n123 -> openstreetmap.org/node/123.
-- Dashboard memakai awalan ini untuk menampilkan "Sumber: OpenStreetMap".
--
-- Aman dijalankan ulang: baris yang sudah ada (termasuk yang sudah diubah pengurus) tidak
-- ditimpa. Cakupan OpenStreetMap di desa tidak selengkap Google Maps; pengurus bisa menambah
-- atau memperbaiki pin lewat tombol Tambah/Ubah di peta.

INSERT INTO titik_patokan (id_patokan, nama, kategori, latitude, longitude, keterangan)
VALUES
${values}
ON CONFLICT (id_patokan) DO NOTHING;
`;
}

const retrievedOn = new Date().toISOString().slice(0, 10);
const { json, source } = args.input
  ? { json: JSON.parse(fs.readFileSync(args.input, "utf8")), source: `berkas ${path.basename(String(args.input))}` }
  : await download();

const rows = curate(json.elements ?? []);
if (rows.length === 0) throw new Error("Tidak ada titik yang lolos penyaringan; periksa respons Overpass.");

const sql = toSql(rows, source, retrievedOn);
if (args.out) {
  fs.writeFileSync(String(args.out), sql, "utf8");
  console.error(`Menulis ${rows.length} titik ke ${args.out}`);
} else {
  process.stdout.write(sql);
}
