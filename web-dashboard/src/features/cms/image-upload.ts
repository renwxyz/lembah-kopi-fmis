/**
 * Aturan unggah foto CMS yang dipakai bersama oleh tombol "Pilih Foto" dan seret-lepas (drag and drop).
 * Tanpa React supaya bisa diuji langsung (npm test).
 */

export const ACCEPTED_IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/jpg"];
export const ACCEPT_ATTRIBUTE = ACCEPTED_IMAGE_TYPES.join(",");
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Pesan galat untuk foto yang tidak boleh diunggah, atau null bila foto boleh. */
export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return "Format harus berupa foto JPG atau PNG";
  if (file.size <= 0) return "Berkas foto kosong atau rusak";
  if (file.size > MAX_IMAGE_BYTES) return "Ukuran foto maksimal 10 MB";
  return null;
}

/**
 * Apakah yang sedang diseret adalah berkas dari komputer? Teks atau tautan yang diseret
 * (misalnya dari halaman lain) tidak boleh memicu kotak lepas.
 */
export function dragHasFiles(types: ArrayLike<string> | null | undefined): boolean {
  return !!types && Array.prototype.includes.call(types, "Files");
}

/** Kolom foto hanya menerima satu foto: ambil yang pertama dan hitung sisanya yang diabaikan. */
export function pickDroppedFile<T>(files: ArrayLike<T> | null | undefined): { file: T | null; ignored: number } {
  const count = files?.length ?? 0;
  if (!files || count === 0) return { file: null, ignored: 0 };
  return { file: files[0], ignored: count - 1 };
}
