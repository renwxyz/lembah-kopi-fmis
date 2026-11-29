import { test } from "node:test";
import assert from "node:assert/strict";
import { formatTanggal } from "./utils.ts";

test("formatTanggal: format Indonesia tanpa nol di depan hari", () => {
  assert.equal(formatTanggal("2026-11-21"), "21 November 2026");
  assert.equal(formatTanggal("2026-01-05"), "5 Januari 2026");
});

test("formatTanggal: awal dan akhir tahun tidak bergeser hari/bulan karena zona waktu", () => {
  assert.equal(formatTanggal("2026-01-01"), "1 Januari 2026");
  assert.equal(formatTanggal("2026-12-31"), "31 Desember 2026");
});

test("formatTanggal: masukan yang bukan tanggal dikembalikan apa adanya", () => {
  assert.equal(formatTanggal("bukan-tanggal"), "bukan-tanggal");
  assert.equal(formatTanggal(""), "");
});
