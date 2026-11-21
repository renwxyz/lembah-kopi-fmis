import type { ArticleStatus } from "./types";

/** Tanggal hari ini di zona WIB, format YYYY-MM-DD (cocok dengan input type="date" dan tanggal terbit server). */
export function todayWib(now: Date = new Date()): string {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
}

export type ArticleStatusLabel = "Draf" | "Terjadwal" | "Terbit";

/**
 * Label yang dilihat admin: artikel TERBIT bertanggal di masa depan belum tampil di situs publik
 * (tampil otomatis pada tanggalnya), jadi disebut "Terjadwal". Tanggal kosong dianggap hari ini
 * (server mengisinya dengan hari ini saat disimpan).
 */
export function articleStatusLabel(status: ArticleStatus, tanggal: string, today: string): ArticleStatusLabel {
  if (status !== "TERBIT") return "Draf";
  return tanggal !== "" && tanggal > today ? "Terjadwal" : "Terbit";
}
