import type { ArticleBlock, ArticleBlockType, ArticleInput } from "./types";

/** Batas yang sama dengan server (core-system/internal/service/cms_article.go). */
export const MAX_ARTICLE_BLOCKS = 60;
const MAX_TITLE = 150;
const MAX_SUMMARY = 300;
const MAX_PARAGRAPH = 5000;
const MAX_SUBHEADING = 120;
const MAX_CAPTION = 200;

/** Hitung karakter per code point, sama seperti server (rune), bukan unit UTF-16 (emoji = 1). */
export function charCount(text: string): number {
  return [...text].length;
}

/** Menambah blok kosong di akhir; berhenti di batas 60 blok. Tidak mengubah masukan. */
export function addBlock(blocks: ArticleBlock[], tipe: ArticleBlockType): ArticleBlock[] {
  if (blocks.length >= MAX_ARTICLE_BLOCKS) return blocks;
  const block: ArticleBlock =
    tipe === "gambar" ? { tipe, foto_key: "", keterangan: "" } : { tipe, teks: "" };
  return [...blocks, block];
}

/** Menukar blok dengan tetangganya (-1 naik, +1 turun); di tepi atau indeks salah tidak berubah. */
export function moveBlock(blocks: ArticleBlock[], index: number, direction: -1 | 1): ArticleBlock[] {
  const target = index + direction;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function removeBlock(blocks: ArticleBlock[], index: number): ArticleBlock[] {
  if (index < 0 || index >= blocks.length) return blocks;
  return blocks.filter((_, i) => i !== index);
}

export function updateBlock(
  blocks: ArticleBlock[],
  index: number,
  patch: Partial<ArticleBlock>,
): ArticleBlock[] {
  if (index < 0 || index >= blocks.length) return blocks;
  return blocks.map((block, i) => (i === index ? { ...block, ...patch } : block));
}

/** Apakah blok sudah berisi sesuatu yang akan hilang bila dihapus (dipakai untuk meminta konfirmasi). */
export function blockHasContent(block: ArticleBlock): boolean {
  if (block.tipe === "gambar") {
    return (block.foto_key ?? "").trim() !== "" || (block.keterangan ?? "").trim() !== "";
  }
  return (block.teks ?? "").trim() !== "";
}

/**
 * Pemeriksaan sisi klien dengan aturan yang sama seperti server, supaya admin mendapat pesan
 * jelas sebelum menyimpan. Mengembalikan pesan pertama yang gagal, atau null bila lolos.
 */
export function validateArticleForm(input: ArticleInput): string | null {
  const judul = input.judul.trim();
  const ringkasan = input.ringkasan.trim();

  if (judul === "") return "Judul artikel wajib diisi";
  if (charCount(judul) > MAX_TITLE) return `Judul artikel maksimal ${MAX_TITLE} karakter`;
  if (charCount(ringkasan) > MAX_SUMMARY) return `Ringkasan maksimal ${MAX_SUMMARY} karakter`;
  if (input.isi.length > MAX_ARTICLE_BLOCKS) return `Artikel maksimal ${MAX_ARTICLE_BLOCKS} blok`;

  let hasParagraph = false;
  for (let i = 0; i < input.isi.length; i++) {
    const block = input.isi[i];
    const n = i + 1;
    if (block.tipe === "gambar") {
      if (!(block.foto_key ?? "").trim()) return `Blok ke-${n}: foto belum diunggah`;
      if (charCount((block.keterangan ?? "").trim()) > MAX_CAPTION) {
        return `Blok ke-${n}: keterangan gambar maksimal ${MAX_CAPTION} karakter`;
      }
      continue;
    }
    const teks = (block.teks ?? "").trim();
    if (teks === "") return `Blok ke-${n} masih kosong: isi teksnya atau hapus blok itu`;
    if (block.tipe === "paragraf") {
      if (charCount(teks) > MAX_PARAGRAPH) return `Blok ke-${n}: paragraf maksimal ${MAX_PARAGRAPH} karakter`;
      hasParagraph = true;
    } else if (charCount(teks) > MAX_SUBHEADING) {
      return `Blok ke-${n}: subjudul maksimal ${MAX_SUBHEADING} karakter`;
    }
  }

  if (input.status === "TERBIT") {
    if (ringkasan === "") return "Ringkasan wajib diisi agar artikel bisa terbit";
    if (!input.header_foto_key.trim()) return "Gambar header wajib diunggah agar artikel bisa terbit";
    if (!hasParagraph) return "Artikel terbit minimal punya satu paragraf";
  }
  return null;
}
