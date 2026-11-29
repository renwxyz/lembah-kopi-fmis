export type TextPart =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string };

// Alamat web: http(s):// atau www. diikuti karakter yang bukan spasi, kurung sudut, atau kutip.
// Skema lain (javascript:, data:, mailto:, dst.) tidak pernah dikenali sebagai tautan.
const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Membuang tanda baca penutup kalimat yang ikut tertangkap ("...id/x." atau "(lihat ...id/x)"). */
function trimTrailing(raw: string): string {
  let url = raw;
  for (;;) {
    const last = url[url.length - 1];
    if (last && ".,;:!?'\"]}".includes(last)) {
      url = url.slice(0, -1);
    } else if (last === ")" && count(url, ")") > count(url, "(")) {
      url = url.slice(0, -1); // kurung penutup yang tidak punya pasangan di dalam alamat
    } else {
      return url;
    }
  }
}

/** Sisa alamat harus memuat huruf atau angka (bukan sekadar "http://" atau "www."). */
function isUsable(url: string): boolean {
  return /[A-Za-z0-9]/.test(url.replace(/^(?:https?:\/\/|www\.)/i, ""));
}

/**
 * Memecah teks paragraf menjadi bagian teks dan bagian tautan. Admin cukup menempel alamat web;
 * tidak ada sintaks khusus. Hasilnya dirender sebagai elemen React (bukan HTML), jadi teks lain
 * tetap aman. Menyambung semua `value` menghasilkan kembali teks aslinya.
 */
export function linkifyText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let cursor = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const last = parts[parts.length - 1];
    if (last?.type === "text") last.value += value;
    else parts.push({ type: "text", value });
  };

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const url = trimTrailing(match[0]);
    pushText(text.slice(cursor, start));
    if (isUsable(url)) {
      parts.push({ type: "link", value: url, href: /^www\./i.test(url) ? `https://${url}` : url });
      pushText(match[0].slice(url.length));
    } else {
      pushText(match[0]);
    }
    cursor = start + match[0].length;
  }
  pushText(text.slice(cursor));
  return parts;
}
