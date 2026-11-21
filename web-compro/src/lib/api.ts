import type { Article, ArticlesPage, PublicHomeData, SiteSettings } from "@/types";
import { FALLBACK_SETTINGS } from "@/lib/site-settings";

const API_BASE_URL =
  process.env.CORE_SYSTEM_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8080/api/v1";

export async function getPublicHomeData(): Promise<PublicHomeData | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/public/home`, {
      cache: "no-store", // selalu ambil data terbaru dari API (lihat catatan di app/page.tsx)
    });

    if (!res.ok) {
      console.error(`Gagal memuat data public home: status ${res.status}`);
      return null;
    }

    const json = await res.json();
    return json.data as PublicHomeData;
  } catch (error) {
    console.error("Koneksi API public home gagal:", error);
    return null;
  }
}


/** Satu halaman daftar artikel untuk /artikel. Melempar galat bila API gagal (tampil error.tsx). */
export async function getPublicArticles(page: number): Promise<ArticlesPage> {
  const res = await fetch(`${API_BASE_URL}/public/artikel?page=${page}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Gagal memuat daftar artikel: status ${res.status}`);
  }
  const json = await res.json();
  return json.data as ArticlesPage;
}

/**
 * Satu artikel terbit lengkap. null HANYA untuk 404 (slug tak ada atau masih draf);
 * galat lain melempar supaya error.tsx tampil, bukan 404 palsu.
 */
export async function getPublicArticle(slug: string): Promise<Article | null> {
  const res = await fetch(`${API_BASE_URL}/public/artikel/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Gagal memuat artikel: status ${res.status}`);
  }
  const json = await res.json();
  return json.data as Article;
}

/**
 * Pengaturan situs untuk navbar/footer di halaman selain beranda. Memakai endpoint pengaturan yang ringan
 * (bukan seluruh /public/home); data cadangan dipakai bila API gagal.
 */
export async function getPublicSettings(): Promise<SiteSettings> {
  try {
    const res = await fetch(`${API_BASE_URL}/public/pengaturan`, { cache: "no-store" });
    if (!res.ok) {
      console.error(`Gagal memuat pengaturan situs: status ${res.status}`);
      return FALLBACK_SETTINGS;
    }
    const json = await res.json();
    return (json.data as SiteSettings) || FALLBACK_SETTINGS;
  } catch (error) {
    console.error("Koneksi API pengaturan situs gagal:", error);
    return FALLBACK_SETTINGS;
  }
}
