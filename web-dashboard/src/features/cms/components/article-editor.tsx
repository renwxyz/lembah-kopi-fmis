"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useCmsArticle, useCreateCmsArticle, useUpdateCmsArticle } from "../hooks";
import {
  MAX_ARTICLE_BLOCKS,
  addBlock,
  blockHasContent,
  charCount,
  moveBlock,
  removeBlock,
  updateBlock,
  validateArticleForm,
} from "../article-blocks";
import { articleStatusLabel, todayWib } from "../article-dates";
import { ImageUploadField } from "./image-upload-field";
import type {
  Article,
  ArticleBlock,
  ArticleBlockType,
  ArticleInput,
  ArticleStatus,
} from "../types";

/** Blok di editor membawa id stabil (uid) untuk kunci React; uid tidak pernah dikirim ke server. */
type EditorBlock = ArticleBlock & { uid: string };

interface FormState {
  judul: string;
  ringkasan: string;
  header_foto_key: string;
  header_foto_url: string;
  status: ArticleStatus;
  /** Kosong = server memakai tanggal hari ini (WIB) saat disimpan. */
  tanggal_terbit: string;
  blocks: EditorBlock[];
}

const BLOCK_LABEL: Record<ArticleBlockType, string> = {
  paragraf: "Paragraf",
  subjudul: "Subjudul",
  gambar: "Gambar",
};

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-coffee-900 focus:border-primary focus:outline-hidden";

const iconButtonClass =
  "flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:bg-primary-tint hover:text-coffee-900 disabled:cursor-not-allowed disabled:opacity-40";

let uidCounter = 0;
const newUid = () => `blok-${++uidCounter}`;

/** Memberi uid pada blok yang belum punya (blok baru dari addBlock); blok lama dipertahankan apa adanya. */
function withUids(blocks: ArticleBlock[]): EditorBlock[] {
  return blocks.map((block) =>
    "uid" in block && typeof block.uid === "string"
      ? (block as EditorBlock)
      : { ...block, uid: newUid() },
  );
}

function emptyForm(): FormState {
  return {
    judul: "",
    ringkasan: "",
    header_foto_key: "",
    header_foto_url: "",
    status: "DRAF",
    tanggal_terbit: "",
    blocks: [],
  };
}

function fromArticle(article: Article): FormState {
  return {
    judul: article.judul,
    ringkasan: article.ringkasan,
    header_foto_key: article.header_foto_key ?? "",
    header_foto_url: article.header_foto_url ?? "",
    status: article.status,
    tanggal_terbit: article.tanggal_terbit,
    blocks: withUids(article.isi),
  };
}

/** Penghitung karakter per code point (sama dengan server); merah bila melebihi batas. */
function CharCounter({ value, max }: { value: string; max: number }) {
  const count = charCount(value);
  const over = count > max;
  return (
    <span className={`text-[10px] ${over ? "font-semibold text-danger" : "text-text-muted"}`}>
      {count}/{max} karakter{over ? " (melebihi batas)" : ""}
    </span>
  );
}

interface ArticleEditorProps {
  /** null = artikel baru. */
  articleId: string | null;
  onClose: () => void;
  /** Memberi tahu induk bila ada perubahan belum disimpan (dipakai untuk menjaga pindah tab). */
  onDirtyChange?: (dirty: boolean) => void;
}

export function ArticleEditor({ articleId, onClose, onDirtyChange }: ArticleEditorProps) {
  const isEdit = articleId !== null;
  const { data: article, isLoading, error: loadError } = useCmsArticle(articleId);
  const createMutation = useCreateCmsArticle();
  const updateMutation = useUpdateCmsArticle();
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const baseId = useId();

  const [form, setForm] = useState<FormState>(() => emptyForm());
  // Data artikel yang diedit dimasukkan ke form sekali saja; refetch di latar tidak boleh
  // menimpa ketikan yang belum disimpan.
  const [initialized, setInitialized] = useState(!isEdit);
  const [dirty, setDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Jumlah foto yang sedang diunggah; Simpan menunggu sampai 0 supaya foto baru tidak hilang.
  const [uploadingCount, setUploadingCount] = useState(0);
  const reportUploading = useCallback((uploading: boolean) => {
    setUploadingCount((count) => Math.max(0, count + (uploading ? 1 : -1)));
  }, []);

  const blockListRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<{ uid: string; action: "up" | "down" } | null>(null);

  if (article && !initialized) {
    setInitialized(true);
    setForm(fromArticle(article));
  }

  // Induk (halaman CMS) perlu tahu agar pindah tab tidak membuang artikel yang belum disimpan.
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  // Penjaga perubahan belum disimpan. beforeunload hanya berlaku saat halaman benar-benar dimuat ulang
  // atau ditutup; klik tautan internal (mis. menu sidebar) adalah navigasi sisi klien yang tidak
  // memicunya, jadi klik tautan ditangkap dan dikonfirmasi di sini.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const guardLinks = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!anchor || anchor.getAttribute("target") === "_blank") return;
      if (!confirm("Ada perubahan yang belum disimpan. Tinggalkan halaman ini dan buang perubahan?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardLinks, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guardLinks, true);
    };
  }, [dirty]);

  // Setelah blok digeser, node tombolnya berpindah posisi dan fokus papan ketik hilang: kembalikan
  // fokus ke tombol geser blok yang sama (atau arah sebaliknya bila sudah di ujung).
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const find = (action: string) =>
      blockListRef.current?.querySelector<HTMLButtonElement>(
        `button[data-uid="${target.uid}"][data-action="${action}"]`,
      );
    const preferred = find(target.action);
    const fallback = find(target.action === "up" ? "down" : "up");
    (preferred && !preferred.disabled ? preferred : fallback)?.focus();
  }, [form.blocks]);

  // Semua perubahan memakai bentuk fungsional: unggahan foto selesai belakangan dan
  // tidak boleh menimpa ketikan di bagian lain.
  const change = (patch: Partial<Omit<FormState, "blocks">>) => {
    setForm((current) => ({ ...current, ...patch }));
    setDirty(true);
    setErrorMsg(null);
  };

  const editBlocks = (edit: (blocks: ArticleBlock[]) => ArticleBlock[]) => {
    setForm((current) => ({ ...current, blocks: withUids(edit(current.blocks)) }));
    setDirty(true);
    setErrorMsg(null);
  };

  /** Mengubah blok lewat uid (bukan indeks), aman walau blok digeser saat foto masih diunggah. */
  const patchBlock = (uid: string, patch: Partial<ArticleBlock>) => {
    editBlocks((blocks) => {
      const index = (blocks as EditorBlock[]).findIndex((block) => block.uid === uid);
      return index < 0 ? blocks : updateBlock(blocks, index, patch);
    });
  };

  const handleMove = (block: EditorBlock, index: number, direction: -1 | 1) => {
    pendingFocus.current = { uid: block.uid, action: direction === -1 ? "up" : "down" };
    editBlocks((blocks) => moveBlock(blocks, index, direction));
  };

  const handleRemove = (block: EditorBlock, index: number) => {
    if (
      blockHasContent(block) &&
      !confirm(`Hapus ${BLOCK_LABEL[block.tipe].toLowerCase()} ini? Isinya akan hilang.`)
    ) {
      return;
    }
    editBlocks((blocks) => removeBlock(blocks, index));
  };

  const handleBack = () => {
    if (dirty && !confirm("Ada perubahan yang belum disimpan. Tinggalkan editor dan buang perubahan?")) {
      return;
    }
    onClose();
  };

  const handleSave = () => {
    const input: ArticleInput = {
      judul: form.judul.trim(),
      ringkasan: form.ringkasan.trim(),
      header_foto_key: form.header_foto_key,
      isi: form.blocks,
      status: form.status,
      tanggal_terbit: form.tanggal_terbit,
    };
    const problem = validateArticleForm(input);
    if (problem) {
      setErrorMsg(problem);
      return;
    }
    setErrorMsg(null);

    const callbacks = {
      onSuccess: () => {
        setDirty(false);
        onClose();
      },
      onError: (err: unknown) =>
        setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan artikel."),
    };
    if (isEdit) {
      updateMutation.mutate({ id: articleId, data: input }, callbacks);
    } else {
      createMutation.mutate(input, callbacks);
    }
  };

  if (isEdit && isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-text-muted" />
      </div>
    );
  }

  // Hanya sebelum form terisi: galat refetch di latar tidak boleh mengganti editor yang sedang diisi.
  if (isEdit && loadError && !initialized) {
    return (
      <div className="space-y-4 rounded-2xl border border-danger/25 bg-danger-tint p-6">
        <p className="text-sm font-medium text-danger-ink">
          {loadError instanceof Error ? loadError.message : "Artikel tidak dapat dimuat."}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-coffee-900"
        >
          Kembali ke daftar
        </button>
      </div>
    );
  }

  const atBlockLimit = form.blocks.length >= MAX_ARTICLE_BLOCKS;
  const isUploading = uploadingCount > 0;
  const statusLabel = articleStatusLabel(form.status, form.tanggal_terbit, todayWib());

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-coffee-900 hover:bg-primary-tint"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke daftar</span>
        </button>
        <h2 className="text-base font-bold text-coffee-900">
          {isEdit ? "Edit Artikel" : "Tulis Artikel Baru"}
        </h2>
      </div>

      {/* 1. INFORMASI UTAMA */}
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-coffee-900">1. Judul, Ringkasan & Gambar Header</h3>
          <p className="text-xs text-text-muted">
            Judul dan ringkasan tampil di daftar artikel. Gambar header tampil lebar di bagian atas halaman artikel.
          </p>
        </div>

        <div>
          <label htmlFor={`${baseId}-judul`} className="mb-1 block text-xs font-semibold text-coffee-900">
            Judul Artikel <span className="text-danger">*</span>
          </label>
          <input
            id={`${baseId}-judul`}
            type="text"
            placeholder="Contoh: Panen Raya Ceri Merah di Lahan Atas"
            value={form.judul}
            onChange={(e) => change({ judul: e.target.value })}
            className={`${inputClass} bg-cream-50`}
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-[11px] text-text-muted">
              {isEdit && article ? (
                <>
                  Alamat artikel: <span className="font-mono">/artikel/{article.slug}</span>{" "}
                  {article.slug_dikunci
                    ? "(terkunci sejak pertama terbit, tidak berubah walau judul diganti)"
                    : "(masih mengikuti judul; terkunci saat pertama kali diterbitkan)"}
                </>
              ) : (
                "Alamat artikel dibuat otomatis dari judul dan terkunci saat pertama kali diterbitkan."
              )}
            </p>
            <CharCounter value={form.judul} max={150} />
          </div>
        </div>

        <div>
          <label htmlFor={`${baseId}-ringkasan`} className="mb-1 block text-xs font-semibold text-coffee-900">
            Ringkasan (tampil di kartu daftar artikel)
          </label>
          <textarea
            id={`${baseId}-ringkasan`}
            rows={3}
            placeholder="Satu atau dua kalimat yang merangkum isi artikel."
            value={form.ringkasan}
            onChange={(e) => change({ ringkasan: e.target.value })}
            className={`${inputClass} bg-cream-50`}
          />
          <CharCounter value={form.ringkasan} max={300} />
        </div>

        <ImageUploadField
          label="Gambar Header"
          folder="artikel"
          currentKey={form.header_foto_key}
          currentUrl={form.header_foto_url}
          onUploadingChange={reportUploading}
          onSuccess={(key, url) => change({ header_foto_key: key, header_foto_url: url })}
          onRemove={() => change({ header_foto_key: "", header_foto_url: "" })}
        />
      </div>

      {/* 2. ISI ARTIKEL (BLOK) */}
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-coffee-900">2. Isi Artikel</h3>
          <p className="text-xs text-text-muted">
            Susun artikel dari blok: paragraf, subjudul, dan gambar. Gunakan tombol panah untuk memindahkan urutan.
            Alamat web (https://...) di dalam paragraf otomatis menjadi tautan yang bisa diklik. Maksimal{" "}
            {MAX_ARTICLE_BLOCKS} blok.
          </p>
        </div>

        {form.blocks.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-cream-50 p-6 text-center text-xs text-text-muted">
            Belum ada isi. Tambahkan paragraf pertama dengan tombol di bawah.
          </div>
        )}

        <div ref={blockListRef} className="space-y-3">
          {form.blocks.map((block, index) => {
            const number = index + 1;
            const name = `${BLOCK_LABEL[block.tipe]} nomor ${number}`;
            return (
              <div key={block.uid} className="space-y-3 rounded-xl border border-border bg-cream-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {BLOCK_LABEL[block.tipe]} · #{number}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-uid={block.uid}
                      data-action="up"
                      aria-label={`Geser ${name} ke atas`}
                      title="Geser ke atas"
                      disabled={index === 0}
                      onClick={() => handleMove(block, index, -1)}
                      className={iconButtonClass}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      data-uid={block.uid}
                      data-action="down"
                      aria-label={`Geser ${name} ke bawah`}
                      title="Geser ke bawah"
                      disabled={index === form.blocks.length - 1}
                      onClick={() => handleMove(block, index, 1)}
                      className={iconButtonClass}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${name}`}
                      title="Hapus blok"
                      onClick={() => handleRemove(block, index)}
                      className={`${iconButtonClass} hover:bg-danger-tint hover:text-danger`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {block.tipe === "paragraf" && (
                  <div>
                    <textarea
                      rows={5}
                      aria-label={name}
                      placeholder="Tulis paragraf di sini. Baris baru akan dipertahankan di halaman artikel."
                      value={block.teks ?? ""}
                      onChange={(e) => patchBlock(block.uid, { teks: e.target.value })}
                      className={inputClass}
                    />
                    <CharCounter value={block.teks ?? ""} max={5000} />
                  </div>
                )}

                {block.tipe === "subjudul" && (
                  <div>
                    <input
                      type="text"
                      aria-label={name}
                      placeholder="Subjudul bagian"
                      value={block.teks ?? ""}
                      onChange={(e) => patchBlock(block.uid, { teks: e.target.value })}
                      className={`${inputClass} font-semibold`}
                    />
                    <CharCounter value={block.teks ?? ""} max={120} />
                  </div>
                )}

                {block.tipe === "gambar" && (
                  <div className="space-y-3">
                    <ImageUploadField
                      label={`Foto (${name})`}
                      folder="artikel"
                      currentKey={block.foto_key}
                      currentUrl={block.foto_url}
                      onUploadingChange={reportUploading}
                      onSuccess={(key, url) => patchBlock(block.uid, { foto_key: key, foto_url: url })}
                      onRemove={() => patchBlock(block.uid, { foto_key: "", foto_url: "" })}
                    />
                    <div>
                      <label
                        htmlFor={`${baseId}-${block.uid}-ket`}
                        className="mb-1 block text-xs font-semibold text-coffee-900"
                      >
                        Keterangan Foto (opsional)
                      </label>
                      <input
                        id={`${baseId}-${block.uid}-ket`}
                        type="text"
                        placeholder="Contoh: Petik merah di lahan atas"
                        value={block.keterangan ?? ""}
                        onChange={(e) => patchBlock(block.uid, { keterangan: e.target.value })}
                        className={inputClass}
                      />
                      <CharCounter value={block.keterangan ?? ""} max={200} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {(["paragraf", "subjudul", "gambar"] as const).map((tipe) => (
            <button
              key={tipe}
              type="button"
              disabled={atBlockLimit}
              onClick={() => editBlocks((blocks) => addBlock(blocks, tipe))}
              className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-coffee-900 hover:bg-primary-tint disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{BLOCK_LABEL[tipe]}</span>
            </button>
          ))}
          {atBlockLimit && (
            <span className="self-center text-[11px] text-text-muted">Batas {MAX_ARTICLE_BLOCKS} blok tercapai.</span>
          )}
        </div>
      </div>

      {/* 3. PENERBITAN */}
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-coffee-900">3. Penerbitan</h3>
          <p className="text-xs text-text-muted">
            Draf tidak tampil di situs publik. Artikel Terbit tampil mulai tanggal terbitnya, urut dari tanggal terbaru.
            Tanggal di masa depan membuat artikel <strong>terjadwal</strong>: baru tampil otomatis pada tanggal itu.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-status`} className="mb-1 block text-xs font-semibold text-coffee-900">
              Status
            </label>
            <select
              id={`${baseId}-status`}
              value={form.status}
              onChange={(e) => change({ status: e.target.value as ArticleStatus })}
              className={`${inputClass} bg-cream-50`}
            >
              <option value="DRAF">Draf (belum tampil di situs publik)</option>
              <option value="TERBIT">Terbit (tampil di situs publik)</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${baseId}-tanggal`} className="mb-1 block text-xs font-semibold text-coffee-900">
              Tanggal Terbit
            </label>
            <input
              id={`${baseId}-tanggal`}
              type="date"
              value={form.tanggal_terbit}
              onChange={(e) => change({ tanggal_terbit: e.target.value })}
              className={`${inputClass} bg-cream-50`}
            />
            <span className="text-[10px] text-text-muted">
              Kosongkan untuk memakai tanggal hari ini saat disimpan.
            </span>
          </div>
        </div>
        {statusLabel === "Terjadwal" && (
          <p className="rounded-xl bg-info-tint px-3.5 py-2 text-xs font-medium text-info-ink">
            Terjadwal: artikel ini baru akan tampil di situs publik mulai tanggal {form.tanggal_terbit}.
          </p>
        )}
      </div>

      {/* BAR SIMPAN MELEKAT: foto yang diunggah baru terpasang ke artikel setelah Simpan */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-col gap-2 rounded-2xl border border-border bg-surface/95 p-3 shadow-md backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-5 text-xs" role="status" aria-live="polite">
          {errorMsg ? (
            <p role="alert" className="font-medium text-danger">
              {errorMsg}
            </p>
          ) : isUploading ? (
            <p className="flex items-center gap-1.5 font-medium text-coffee-900">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Menunggu foto selesai diunggah…
            </p>
          ) : dirty ? (
            <p className="flex items-center gap-1.5 font-medium text-warning-ink">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-warning-ink" />
              Ada perubahan yang belum disimpan
            </p>
          ) : (
            <p className="text-text-muted">Tidak ada perubahan.</p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted hover:bg-primary-tint"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isUploading}
            className="flex min-h-10 items-center gap-2 rounded-full bg-primary px-6 py-2 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Simpan Artikel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
