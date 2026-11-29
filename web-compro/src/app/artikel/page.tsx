import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { SectionHeading } from "@/components/section-heading";
import { ArticleCard } from "@/components/article-card";
import { ArticlePagination } from "@/components/article-pagination";
import { parsePageParam } from "@/lib/pagination";
import { getPublicArticles, getPublicSettings } from "@/lib/api";

// Selalu dirender saat dibuka (lihat catatan di app/page.tsx).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Artikel | Kelompok Tani Lembah Kopi",
  description: "Laporan kegiatan dan cerita dari ladang kopi Desa Glodogan.",
};

interface ArticlesPageProps {
  searchParams: Promise<{ halaman?: string | string[] }>;
}

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const page = parsePageParam((await searchParams).halaman);
  const [result, settings] = await Promise.all([getPublicArticles(page), getPublicSettings()]);
  const articles = result.items;
  const totalPages = Math.max(1, Math.ceil(result.total / result.page_size));
  // Halaman di luar jangkauan (mis. artikel sudah berkurang): arahkan ke halaman terakhir.
  if (page > totalPages) redirect(totalPages <= 1 ? "/artikel" : `/artikel?halaman=${totalPages}`);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Halaman ini tidak punya foto hero, jadi navbar solid sejak di atas */}
      <Navbar onHome={false} solidAtTop activeId="artikel" />
      <main className="flex-1 bg-cream-50 pt-[70px]">
        <section className="section-y">
          <div className="container-lk">
            <SectionHeading
              eyebrow="Kabar dari Ladang"
              title="Artikel & Cerita Kebun"
              subtitle="Laporan kegiatan dan cerita dari ladang kopi Desa Glodogan."
            />

            {articles.length === 0 ? (
              <p className="py-12 text-center text-lg text-text-muted">Belum ada artikel.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {articles.map((article) => (
                  <li key={article.id_artikel}>
                    <ArticleCard article={article} />
                  </li>
                ))}
              </ul>
            )}

            <ArticlePagination page={page} totalPages={totalPages} />
          </div>
        </section>
      </main>
      <Footer settings={settings} onHome={false} />
    </div>
  );
}
