import { test } from "node:test";
import assert from "node:assert/strict";
import { articleStatusLabel, todayWib } from "./article-dates.ts";

test("todayWib: memakai tanggal zona WIB, bukan UTC", () => {
  assert.equal(todayWib(new Date("2026-11-21T05:00:00Z")), "2026-11-21");
  // 17:30 UTC = 00:30 WIB hari berikutnya
  assert.equal(todayWib(new Date("2026-11-21T17:30:00Z")), "2026-11-22");
  assert.equal(todayWib(new Date("2026-12-31T20:00:00Z")), "2027-01-01");
});

test("articleStatusLabel: Draf, Terbit, dan Terjadwal (terbit bertanggal masa depan)", () => {
  assert.equal(articleStatusLabel("DRAF", "2026-11-21", "2026-11-21"), "Draf");
  assert.equal(articleStatusLabel("DRAF", "2027-01-01", "2026-11-21"), "Draf", "draf tidak pernah terjadwal");
  assert.equal(articleStatusLabel("TERBIT", "2026-11-21", "2026-11-21"), "Terbit", "tanggal hari ini = sudah tampil");
  assert.equal(articleStatusLabel("TERBIT", "2026-11-20", "2026-11-21"), "Terbit");
  assert.equal(articleStatusLabel("TERBIT", "2026-11-22", "2026-11-21"), "Terjadwal");
});

test("articleStatusLabel: tanggal kosong pada artikel terbit dianggap hari ini (server mengisinya)", () => {
  assert.equal(articleStatusLabel("TERBIT", "", "2026-11-21"), "Terbit");
});
