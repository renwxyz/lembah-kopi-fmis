import { test } from "node:test";
import assert from "node:assert/strict";
import { linkifyText } from "./linkify.ts";

const text = (value: string) => ({ type: "text", value });
const link = (value: string, href = value) => ({ type: "link", value, href });

test("linkifyText: teks tanpa alamat web tetap satu bagian teks; kosong tidak menghasilkan apa pun", () => {
  assert.deepEqual(linkifyText("Panen raya berjalan lancar."), [text("Panen raya berjalan lancar.")]);
  assert.deepEqual(linkifyText(""), []);
});

test("linkifyText: alamat https dijadikan tautan, tanda baca penutup kalimat tidak ikut", () => {
  assert.deepEqual(linkifyText("Daftar di https://forms.gle/abc123."), [
    text("Daftar di "),
    link("https://forms.gle/abc123"),
    text("."),
  ]);
  assert.deepEqual(linkifyText("Lihat https://a.id/x, lalu https://b.id/y!"), [
    text("Lihat "),
    link("https://a.id/x"),
    text(", lalu "),
    link("https://b.id/y"),
    text("!"),
  ]);
});

test("linkifyText: tanda kurung seimbang dalam alamat dipertahankan, kurung penutup kalimat dibuang", () => {
  assert.deepEqual(linkifyText("(lihat https://id.wikipedia.org/wiki/Kopi_(minuman))"), [
    text("(lihat "),
    link("https://id.wikipedia.org/wiki/Kopi_(minuman)"),
    text(")"),
  ]);
});

test("linkifyText: www tanpa skema mendapat https://, tetapi teks yang tampil tetap aslinya", () => {
  assert.deepEqual(linkifyText("Kunjungi www.kopilembahglempang.com/artikel sekarang"), [
    text("Kunjungi "),
    link("www.kopilembahglempang.com/artikel", "https://www.kopilembahglempang.com/artikel"),
    text(" sekarang"),
  ]);
});

test("linkifyText: alamat berhenti di spasi dan baris baru", () => {
  assert.deepEqual(linkifyText("a https://x.id/1\nhttps://y.id/2 b"), [
    text("a "),
    link("https://x.id/1"),
    text("\n"),
    link("https://y.id/2"),
    text(" b"),
  ]);
});

// Keamanan: hanya http(s) yang boleh menjadi tautan. Skema lain tidak pernah.
test("linkifyText: javascript:, data:, mailto:, dan HTML tidak pernah menjadi tautan", () => {
  for (const input of ["javascript:alert(1)", "data:text/html,<b>x</b>", "mailto:a@b.id", "<a href=\"https://x.id\">x</a>"]) {
    const parts = linkifyText(input);
    for (const part of parts) {
      if (part.type === "link") {
        assert.match(part.href, /^https?:\/\//, `tautan tak aman dari ${input}`);
        assert.ok(!part.href.includes("<") && !part.href.includes('"'), `href memuat karakter HTML dari ${input}`);
      }
    }
  }
  assert.deepEqual(linkifyText("javascript:alert(1)"), [text("javascript:alert(1)")]);
  assert.deepEqual(linkifyText("http://"), [text("http://")]);
});

test("linkifyText: menyambung kembali semua bagian menghasilkan teks asli (tidak ada yang hilang)", () => {
  const input = "Satu https://a.id/x. Dua www.b.id, tiga (https://c.id/y) selesai.\nBaris baru https://d.id";
  assert.equal(
    linkifyText(input)
      .map((part) => part.value)
      .join(""),
    input,
  );
});
