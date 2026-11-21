import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ARTICLE_BLOCKS,
  addBlock,
  blockHasContent,
  charCount,
  moveBlock,
  removeBlock,
  updateBlock,
  validateArticleForm,
} from "./article-blocks.ts";
import type { ArticleBlock, ArticleInput } from "./types.ts";

const KEY = "artikel/" + "a".repeat(32) + ".webp";

function para(teks: string): ArticleBlock {
  return { tipe: "paragraf", teks };
}

function publishable(): ArticleInput {
  return {
    judul: "Panen Raya Ceri Merah",
    ringkasan: "Ringkasan singkat.",
    header_foto_key: KEY,
    isi: [para("Isi paragraf.")],
    status: "TERBIT",
    tanggal_terbit: "2026-11-21",
  };
}

test("addBlock: menambah blok kosong sesuai tipe di akhir daftar", () => {
  assert.deepEqual(addBlock([], "paragraf"), [{ tipe: "paragraf", teks: "" }]);
  assert.deepEqual(addBlock([para("a")], "subjudul"), [para("a"), { tipe: "subjudul", teks: "" }]);
  assert.deepEqual(addBlock([], "gambar"), [{ tipe: "gambar", foto_key: "", keterangan: "" }]);
});

test("addBlock: berhenti di batas 60 blok dan tidak mengubah masukan", () => {
  const full = Array.from({ length: MAX_ARTICLE_BLOCKS }, (_, i) => para(String(i)));
  const result = addBlock(full, "paragraf");
  assert.equal(MAX_ARTICLE_BLOCKS, 60);
  assert.equal(result.length, 60);
  assert.deepEqual(result, full);
});

test("moveBlock: menukar ke atas dan ke bawah tanpa mengubah array asal", () => {
  const blocks = [para("a"), para("b"), para("c")];
  assert.deepEqual(moveBlock(blocks, 1, -1), [para("b"), para("a"), para("c")]);
  assert.deepEqual(moveBlock(blocks, 1, 1), [para("a"), para("c"), para("b")]);
  assert.deepEqual(blocks, [para("a"), para("b"), para("c")], "array asal tidak boleh berubah");
  assert.notEqual(moveBlock(blocks, 1, -1), blocks);
});

test("moveBlock: di tepi atau indeks di luar rentang tidak mengubah urutan", () => {
  const blocks = [para("a"), para("b"), para("c")];
  assert.deepEqual(moveBlock(blocks, 0, -1), blocks);
  assert.deepEqual(moveBlock(blocks, 2, 1), blocks);
  assert.deepEqual(moveBlock(blocks, 9, -1), blocks);
  assert.deepEqual(moveBlock(blocks, -1, 1), blocks);
});

test("removeBlock: membuang blok pada indeks yang benar; indeks salah tidak mengubah", () => {
  const blocks = [para("a"), para("b"), para("c")];
  assert.deepEqual(removeBlock(blocks, 1), [para("a"), para("c")]);
  assert.deepEqual(removeBlock(blocks, 5), blocks);
  assert.equal(blocks.length, 3, "array asal tidak boleh berubah");
});

test("updateBlock: hanya mengubah blok target", () => {
  const blocks = [para("a"), para("b")];
  assert.deepEqual(updateBlock(blocks, 1, { teks: "B baru" }), [para("a"), para("B baru")]);
  assert.deepEqual(updateBlock(blocks, 7, { teks: "x" }), blocks);
  assert.deepEqual(blocks, [para("a"), para("b")]);
});

test("validateArticleForm: draf cukup berjudul; terbit lengkap lolos", () => {
  const draft: ArticleInput = { ...publishable(), ringkasan: "", header_foto_key: "", isi: [], status: "DRAF" };
  assert.equal(validateArticleForm(draft), null);
  assert.equal(validateArticleForm(publishable()), null);
});

test("validateArticleForm: judul wajib dan maksimal 150 karakter", () => {
  assert.equal(validateArticleForm({ ...publishable(), judul: "   " }), "Judul artikel wajib diisi");
  assert.equal(
    validateArticleForm({ ...publishable(), judul: "a".repeat(151) }),
    "Judul artikel maksimal 150 karakter",
  );
});

test("validateArticleForm: syarat Terbit memberi tiga pesan berbeda", () => {
  assert.equal(
    validateArticleForm({ ...publishable(), ringkasan: " " }),
    "Ringkasan wajib diisi agar artikel bisa terbit",
  );
  assert.equal(
    validateArticleForm({ ...publishable(), header_foto_key: "" }),
    "Gambar header wajib diunggah agar artikel bisa terbit",
  );
  assert.equal(
    validateArticleForm({ ...publishable(), isi: [{ tipe: "subjudul", teks: "Bagian" }] }),
    "Artikel terbit minimal punya satu paragraf",
  );
});

test("validateArticleForm: blok bermasalah disebut nomornya", () => {
  const withBlock = (block: ArticleBlock): ArticleInput => ({ ...publishable(), isi: [para("ok"), block] });
  assert.equal(
    validateArticleForm(withBlock({ tipe: "gambar", foto_key: "", keterangan: "" })),
    "Blok ke-2: foto belum diunggah",
  );
  assert.equal(
    validateArticleForm(withBlock(para("   "))),
    "Blok ke-2 masih kosong: isi teksnya atau hapus blok itu",
  );
  assert.equal(
    validateArticleForm(withBlock({ tipe: "subjudul", teks: "a".repeat(121) })),
    "Blok ke-2: subjudul maksimal 120 karakter",
  );
  assert.equal(
    validateArticleForm(withBlock(para("a".repeat(5001)))),
    "Blok ke-2: paragraf maksimal 5000 karakter",
  );
  assert.equal(
    validateArticleForm(withBlock({ tipe: "gambar", foto_key: KEY, keterangan: "a".repeat(201) })),
    "Blok ke-2: keterangan gambar maksimal 200 karakter",
  );
});

test("validateArticleForm: ringkasan maksimal 300 karakter dan blok maksimal 60", () => {
  assert.equal(
    validateArticleForm({ ...publishable(), ringkasan: "a".repeat(301) }),
    "Ringkasan maksimal 300 karakter",
  );
  const many = Array.from({ length: 61 }, () => para("x"));
  assert.equal(validateArticleForm({ ...publishable(), isi: many }), "Artikel maksimal 60 blok");
});

// Review akhir #7: tombol Hapus blok meminta konfirmasi hanya bila blok ada isinya.
test("blockHasContent: teks kosong atau spasi saja tidak dianggap berisi", () => {
  assert.equal(blockHasContent(para("")), false);
  assert.equal(blockHasContent(para("   \n ")), false);
  assert.equal(blockHasContent({ tipe: "subjudul", teks: "" }), false);
  assert.equal(blockHasContent(para("Halo")), true);
  assert.equal(blockHasContent({ tipe: "subjudul", teks: "Bagian" }), true);
});

test("blockHasContent: blok gambar berisi bila ada foto atau keterangan", () => {
  assert.equal(blockHasContent({ tipe: "gambar", foto_key: "", keterangan: "" }), false);
  assert.equal(blockHasContent({ tipe: "gambar" }), false);
  assert.equal(blockHasContent({ tipe: "gambar", foto_key: KEY, keterangan: "" }), true);
  assert.equal(blockHasContent({ tipe: "gambar", foto_key: "", keterangan: "Foto" }), true);
});

// Review akhir minor #4: penghitung karakter harus sama dengan server (rune), bukan unit UTF-16.
test("charCount: satu emoji dihitung satu karakter, sama seperti server", () => {
  assert.equal(charCount(""), 0);
  assert.equal(charCount("abc"), 3);
  assert.equal(charCount("😀"), 1, "emoji = 2 unit UTF-16 tetapi satu karakter");
  assert.equal(charCount("kopi ☕ enak"), 11);
});
