import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ArticleSummary } from "@/types";
import { SectionHeading } from "@/components/section-heading";
import { ArticleCard } from "@/components/article-card";

interface ArticlesSectionProps {
  articles: ArticleSummary[];
}

/** Beranda: 3 artikel terbit terbaru. Disembunyikan bila belum ada artikel terbit. */
export function ArticlesSection({ articles }: ArticlesSectionProps) {
  if (articles.length === 0) return null;

  return (
    <section id="artikel" className="section-y bg-cream-50">
      <div className="container-lk">
        <div data-reveal>
          <SectionHeading
            eyebrow="Kabar dari Ladang"
            title="Artikel & Cerita Kebun"
            subtitle="Laporan kegiatan dan cerita dari ladang kopi Desa Glodogan."
          />
        </div>

        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.id_artikel} data-reveal>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>

        <div data-reveal className="mt-10 flex justify-center">
          <Link href="/artikel" className="btn btn-outline">
            Lihat semua artikel
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
