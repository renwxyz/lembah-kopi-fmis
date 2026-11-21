/**
 * Id sumber daya (mis. ART-9F8E..., PTK-OSM-001) yang aman disisipkan ke alamat API di sisi server:
 * hanya huruf, angka, "-" dan "_", maksimal 64 karakter. Apa pun yang bisa membelokkan alamat
 * (titik, garis miring, "%", "?", "#", spasi) ditolak.
 */
export function isSafeResourceId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
}

/** Jawaban 400 untuk id yang tidak lolos isSafeResourceId (format sama dengan galat proxy lainnya). */
export function invalidIdResponse(): Response {
  return Response.json({ title: "ID tidak valid", status: 400 }, { status: 400 });
}
