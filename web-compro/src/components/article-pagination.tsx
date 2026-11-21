import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { pageNumbers } from "@/lib/pagination";

interface ArticlePaginationProps {
  page: number;
  totalPages: number;
}

const pageHref = (page: number) => (page <= 1 ? "/artikel" : `/artikel?halaman=${page}`);

const baseClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-[15px] font-medium transition-colors";

/** Navigasi halaman daftar artikel. Tidak tampil bila hanya ada satu halaman. */
export function ArticlePagination({ page, totalPages }: ArticlePaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Halaman artikel" className="mt-12 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link href={pageHref(page - 1)} rel="prev" className={`${baseClass} gap-1.5 border-border bg-surface text-coffee-900 hover:bg-primary-tint`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Sebelumnya
        </Link>
      )}

      {pageNumbers(page, totalPages).map((entry, index) =>
        entry === "…" ? (
          <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-text-muted">
            …
          </span>
        ) : entry === page ? (
          <span key={entry} aria-current="page" className={`${baseClass} border-primary bg-primary text-surface`}>
            {entry}
          </span>
        ) : (
          <Link key={entry} href={pageHref(entry)} aria-label={`Halaman ${entry}`} className={`${baseClass} border-border bg-surface text-coffee-900 hover:bg-primary-tint`}>
            {entry}
          </Link>
        ),
      )}

      {page < totalPages && (
        <Link href={pageHref(page + 1)} rel="next" className={`${baseClass} gap-1.5 border-border bg-surface text-coffee-900 hover:bg-primary-tint`}>
          Berikutnya
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
