import { test } from "node:test";
import assert from "node:assert/strict";
import { canDeleteLandmark, canEditLandmarks } from "./landmark-permissions.ts";

test("canEditLandmarks: super admin dan admin kelompok tani boleh, peran lain tidak", () => {
  assert.equal(canEditLandmarks("SUPER_ADMIN"), true);
  assert.equal(canEditLandmarks("ADMIN_KELOMPOK_TANI"), true);
  assert.equal(canEditLandmarks("GUEST"), false);
  assert.equal(canEditLandmarks(undefined), false);
});

// Admin kini boleh menghapus pin (sebelumnya hanya super admin), tetapi pin utama dilindungi.
test("canDeleteLandmark: admin dan super admin boleh menghapus pin biasa", () => {
  for (const kategori of ["DESA", "IBADAH", "PENDIDIKAN", "PEMERINTAHAN", "KESEHATAN", "JALAN", "LAINNYA"]) {
    assert.equal(canDeleteLandmark("SUPER_ADMIN", kategori), true, `super admin / ${kategori}`);
    assert.equal(canDeleteLandmark("ADMIN_KELOMPOK_TANI", kategori), true, `admin / ${kategori}`);
  }
});

test("canDeleteLandmark: pin utama tidak bisa dihapus siapa pun, peran tak dikenal tidak bisa menghapus", () => {
  assert.equal(canDeleteLandmark("SUPER_ADMIN", "UTAMA"), false);
  assert.equal(canDeleteLandmark("ADMIN_KELOMPOK_TANI", "UTAMA"), false);
  assert.equal(canDeleteLandmark("GUEST", "LAINNYA"), false);
  assert.equal(canDeleteLandmark(undefined, "LAINNYA"), false);
});
