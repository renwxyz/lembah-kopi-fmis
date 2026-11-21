export function formatWhatsAppUrl(
  phone?: string | null,
  text?: string
): string | null {
  if (!phone) return null;
  let cleaned = phone.replace(/[^0-9]/g, "");
  if (!cleaned) return null;
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  }
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${cleaned}${query}`;
}

export function formatPhoneDisplay(phone?: string | null): string {
  if (!phone) return "";
  let cleaned = phone.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  }
  return `+${cleaned}`;
}


/**
 * "2026-11-21" -> "21 November 2026" (locale id-ID). Dihitung di zona UTC supaya hari tidak
 * bergeser; masukan yang bukan tanggal dikembalikan apa adanya.
 */
export function formatTanggal(tanggal: string): string {
  const date = new Date(`${tanggal}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return tanggal;
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
