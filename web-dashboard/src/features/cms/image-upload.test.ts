import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ACCEPT_ATTRIBUTE,
  MAX_IMAGE_BYTES,
  dragHasFiles,
  pickDroppedFile,
  validateImageFile,
} from "./image-upload.ts";

test("validateImageFile: JPG dan PNG sampai 10 MB diterima", () => {
  assert.equal(validateImageFile({ type: "image/jpeg", size: 1024 }), null);
  assert.equal(validateImageFile({ type: "image/png", size: MAX_IMAGE_BYTES }), null);
});

test("validateImageFile: format lain, berkas kosong, dan terlalu besar ditolak dengan pesan jelas", () => {
  assert.equal(validateImageFile({ type: "application/pdf", size: 1024 }), "Format harus berupa foto JPG atau PNG");
  assert.equal(validateImageFile({ type: "image/gif", size: 1024 }), "Format harus berupa foto JPG atau PNG");
  assert.equal(validateImageFile({ type: "", size: 1024 }), "Format harus berupa foto JPG atau PNG", "tipe tidak terbaca");
  assert.equal(validateImageFile({ type: "image/png", size: 0 }), "Berkas foto kosong atau rusak");
  assert.equal(validateImageFile({ type: "image/png", size: MAX_IMAGE_BYTES + 1 }), "Ukuran foto maksimal 10 MB");
});

test("atribut accept memuat semua tipe yang diterima validasi", () => {
  assert.deepEqual(ACCEPT_ATTRIBUTE.split(","), ["image/jpeg", "image/png", "image/jpg"]);
});

test("dragHasFiles: hanya seretan berkas yang dihitung", () => {
  assert.equal(dragHasFiles(["Files"]), true);
  assert.equal(dragHasFiles(["text/plain", "Files"]), true);
  assert.equal(dragHasFiles(["text/plain", "text/uri-list"]), false);
  assert.equal(dragHasFiles([]), false);
  assert.equal(dragHasFiles(null), false);
  assert.equal(dragHasFiles(undefined), false);
});

test("pickDroppedFile: ambil foto pertama dan hitung sisanya", () => {
  assert.deepEqual(pickDroppedFile(["a", "b", "c"]), { file: "a", ignored: 2 });
  assert.deepEqual(pickDroppedFile(["a"]), { file: "a", ignored: 0 });
  assert.deepEqual(pickDroppedFile([]), { file: null, ignored: 0 });
  assert.deepEqual(pickDroppedFile(null), { file: null, ignored: 0 });
});
