import { test } from "node:test";
import assert from "node:assert/strict";
import { pageNumbers, parsePageParam } from "./pagination.ts";

test("parsePageParam: angka bulat positif dipakai, selain itu menjadi halaman 1", () => {
  assert.equal(parsePageParam(undefined), 1);
  assert.equal(parsePageParam("3"), 3);
  assert.equal(parsePageParam(["2", "5"]), 2, "parameter ganda: yang pertama");
  for (const bad of ["0", "-2", "abc", "2.5", "", " 3", "3x", "1e3"]) {
    assert.equal(parsePageParam(bad), 1, JSON.stringify(bad));
  }
  assert.equal(parsePageParam("99999999999"), 100000, "dibatasi agar tidak meluap");
});

test("pageNumbers: halaman sedikit ditampilkan semuanya", () => {
  assert.deepEqual(pageNumbers(1, 1), [1]);
  assert.deepEqual(pageNumbers(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageNumbers(4, 7), [1, 2, 3, 4, 5, 6, 7], "celah satu halaman diisi, bukan elipsis");
});

test("pageNumbers: banyak halaman memakai elipsis, selalu memuat awal, akhir, dan sekitar halaman aktif", () => {
  assert.deepEqual(pageNumbers(1, 20), [1, 2, "…", 20]);
  assert.deepEqual(pageNumbers(2, 20), [1, 2, 3, "…", 20]);
  assert.deepEqual(pageNumbers(10, 20), [1, "…", 9, 10, 11, "…", 20]);
  assert.deepEqual(pageNumbers(20, 20), [1, "…", 19, 20]);
});
