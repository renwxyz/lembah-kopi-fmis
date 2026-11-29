import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ArticleSummary } from "@/types";
import { formatTanggal } from "@/lib/utils";

interface ArticleCardProps {
  article: ArticleSummary;
}

/** Kartu artikel: seluruh kartu adalah tautan ke halaman artikel penuh. */
export function ArticleCard({ article }: ArticleCardProps) {
  return (
    <Link
      href={`/artikel/${article.slug}`}
      className="card-lift group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface"
    >
      <div className="card-zoom aspect-[16/10] overflow-hidden bg-primary-tint">
        {article.header_foto_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.header_foto_url}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <time
          dateTime={article.tanggal_terbit}
          className="text-[13px] font-semibold uppercase tracking-[0.1em] text-text-muted"
        >
          {formatTanggal(article.tanggal_terbit)}
        </time>
        <h3 className="mt-2 font-heading text-xl font-bold leading-snug text-coffee-900 [overflow-wrap:anywhere]">
          {article.judul}
        </h3>
        {article.ringkasan && (
          <p className="mt-2 line-clamp-3 text-base text-text-muted [overflow-wrap:anywhere]">{article.ringkasan}</p>
        )}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
          Baca selengkapnya
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
