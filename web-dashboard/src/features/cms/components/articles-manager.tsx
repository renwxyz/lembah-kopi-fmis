"use client";

import { useState } from "react";
import { Edit2, Image as ImageIcon, Loader2, Newspaper, Plus, Trash2 } from "lucide-react";
import { useCmsArticles, useDeleteCmsArticle } from "../hooks";
import { articleStatusLabel, todayWib } from "../article-dates";
import { ArticleEditor } from "./article-editor";
import { useSession } from "@/features/auth/hooks/use-session";
import type { ArticleSummary } from "../types";

/** "2026-11-21" -> "21 November 2026" (zona UTC agar hari tidak bergeser). */
function formatTanggal(tanggal: string): string {
  const date = new Date(`${tanggal}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return tanggal;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

const BADGE_CLASS = {
  Terbit: "bg-success-tint text-success-ink",
  Terjadwal: "bg-info-tint text-info-ink",
  Draf: "bg-warning-tint text-warning-ink",
} as const;

interface ArticlesManagerProps {
  /** Diteruskan dari editor: true bila ada artikel yang belum disimpan. */
  onDirtyChange?: (dirty: boolean) => void;
}

export function ArticlesManager({ onDirtyChange }: ArticlesManagerProps) {
  const { data: articles = [], isLoading, error, refetch, isFetching } = useCmsArticles();
  const deleteMutation = useDeleteCmsArticle();
  const { data: session } = useSession();
  const isSuperAdmin = session?.role === "SUPER_ADMIN";

  // null = tampilan daftar; { id: null } = artikel baru; { id } = edit artikel itu.
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const handleDelete = (article: ArticleSummary) => {
    if (!confirm(`Hapus artikel "${article.judul}" beserta semua fotonya?`)) return;
    setListError(null);
    deleteMutation.mutate(article.id_artikel, {
      onError: (err: unknown) =>
        setListError(err instanceof Error ? err.message : "Gagal menghapus artikel."),
    });
  };

  if (editing) {
    return (
      <ArticleEditor
        key={editing.id ?? "artikel-baru"}
        articleId={editing.id}
        onClose={() => setEditing(null)}
        onDirtyChange={onDirtyChange}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-text-muted" />
      </div>
    );
  }

  // Galat memuat daftar jangan tampil seperti "belum ada artikel": itu menyesatkan admin.
  if (error && articles.length === 0) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-danger/25 bg-danger-tint p-6">
        <div>
          <h3 className="text-sm font-bold text-danger-ink">Daftar artikel tidak dapat dimuat</h3>
          <p className="mt-1 text-xs text-danger-ink">
            {error instanceof Error ? error.message : "Terjadi kesalahan saat memuat artikel."} Artikel yang sudah ada
            tidak hilang; coba muat ulang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-50"
        >
          {isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Coba lagi</span>
        </button>
      </div>
    );
  }

  const today = todayWib();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-coffee-900">Artikel & Cerita Ladang</h2>
          <p className="text-xs text-text-muted">
            Tulis laporan kegiatan dan cerita dari kebun. Hanya artikel berstatus Terbit yang tampil di situs publik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ id: null })}
          className="flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Tulis Artikel</span>
        </button>
      </div>

      {listError && (
        <p role="alert" className="rounded-xl border border-danger/25 bg-danger-tint p-3 text-xs font-medium text-danger-ink">
          {listError}
        </p>
      )}

      {articles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-cream-50 p-12 text-center">
          <Newspaper className="mx-auto mb-2 h-10 w-10 stroke-[1.5] text-text-muted" />
          <h3 className="text-sm font-bold text-coffee-900">Belum ada artikel</h3>
          <p className="mb-4 mt-1 text-xs text-text-muted">
            Mulai dengan laporan kegiatan yang sudah selesai atau cerita tentang apa yang sedang terjadi di ladang.
          </p>
          <button
            type="button"
            onClick={() => setEditing({ id: null })}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Tulis Artikel Pertama</span>
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {articles.map((article) => {
            const label = articleStatusLabel(article.status, article.tanggal_terbit, today);
            return (
              <li
                key={article.id_artikel}
                className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="h-24 w-full shrink-0 overflow-hidden rounded-xl bg-cream-50 sm:h-20 sm:w-32">
                  {article.header_foto_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={article.header_foto_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-text-muted">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${BADGE_CLASS[label]}`}
                    >
                      {label}
                    </span>
                    <span className="text-[11px] text-text-muted">
                      {label === "Terjadwal" ? "Tampil mulai " : ""}
                      {formatTanggal(article.tanggal_terbit)}
                    </span>
                  </div>
                  <h3 className="truncate text-sm font-bold text-coffee-900">{article.judul}</h3>
                  <p className="line-clamp-2 text-xs text-text-muted">
                    {article.ringkasan || "(Belum ada ringkasan)"}
                  </p>
                  <p className="truncate font-mono text-[10px] text-text-muted">/artikel/{article.slug}</p>
                </div>

                <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
                  <button
                    type="button"
                    onClick={() => setEditing({ id: article.id_artikel })}
                    aria-label={`Edit artikel ${article.judul}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-primary-hover sm:flex-none"
                  >
                    <Edit2 className="h-4 w-4" />
                    <span>Edit</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(article)}
                      disabled={deleteMutation.isPending}
                      aria-label={`Hapus artikel ${article.judul}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-danger/40 px-6 py-2 text-sm font-bold text-danger transition hover:bg-danger-tint disabled:opacity-50 sm:flex-none"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
