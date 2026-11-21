import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { ArticleBody } from "@/components/article-body";
import { getPublicArticle, getPublicSettings } from "@/lib/api";
import { formatTanggal } from "@/lib/utils";

// Selalu dirender saat dibuka: draf yang baru diterbitkan harus langsung tampil dan
// artikel yang dikembalikan ke draf harus langsung hilang (lihat catatan di app/page.tsx).
export const dynamic = "force-dynamic";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicArticle(slug);
  if (!article) return { title: "Artikel Tidak Ditemukan | Kelompok Tani Lembah Kopi" };

  return {
    title: `${article.judul} | Kelompok Tani Lembah Kopi`,
    description: article.ringkasan,
    openGraph: {
      title: article.judul,
      description: article.ringkasan,
      type: "article",
      images: article.header_foto_url ? [article.header_foto_url] : undefined,
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const [article, settings] = await Promise.all([getPublicArticle(slug), getPublicSettings()]);
  if (!article) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onHome={false} activeId="artikel" />
      <main className="flex-1">
        {/* Header selebar layar dengan gradasi gelap seperti hero, agar navbar transparan tetap terbaca */}
        <header className="on-dark relative flex min-h-[max(55svh,420px)] items-end overflow-hidden bg-coffee-800 pt-[70px] text-surface">
          {article.header_foto_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={article.header_foto_url}
              alt=""
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-coffee-900/85 via-coffee-800/50 to-coffee-800/30"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-coffee-900/70 to-transparent"
          />
          <div className="container-lk relative z-10 pb-12 pt-16 lg:pb-16">
            <div className="max-w-3xl">
              <time
                dateTime={article.tanggal_terbit}
                className="text-[13px] font-semibold uppercase tracking-[0.14em] text-sage-300"
              >
                {formatTanggal(article.tanggal_terbit)}
              </time>
              <h1 className="mt-3 text-balance font-heading text-[2rem] font-bold leading-[1.1] tracking-tight text-surface sm:text-5xl [overflow-wrap:anywhere]">
                {article.judul}
              </h1>
              {article.ringkasan && (
                <p className="mt-4 text-lg leading-relaxed text-surface/85 [overflow-wrap:anywhere]">{article.ringkasan}</p>
              )}
            </div>
          </div>
        </header>

        <article className="section-y bg-cream-50">
          <div className="container-lk">
            <div className="mx-auto max-w-[720px]">
              <ArticleBody blocks={article.isi} title={article.judul} />
              <div className="mt-12 border-t border-border pt-6">
                <Link
                  href="/artikel"
                  className="inline-flex min-h-10 items-center gap-2 text-[15px] font-semibold text-primary hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Semua artikel
                </Link>
              </div>
            </div>
          </div>
        </article>
      </main>
      <Footer settings={settings} onHome={false} />
    </div>
  );
}
