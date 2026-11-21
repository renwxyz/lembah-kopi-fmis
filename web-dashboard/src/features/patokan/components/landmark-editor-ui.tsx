"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, MapPin, Trash2, X } from "lucide-react";
import { LANDMARK_CATEGORIES, categoryInfo, formatCoordinate, type LandmarkCategory } from "@/features/patokan/landmark-pins";
import type { LandmarkEditor } from "@/features/patokan/use-landmark-editor";
import type { Landmark } from "@/features/patokan/types";

interface LandmarkEditorUiProps {
  editor: LandmarkEditor;
  /** Menentukan pin mana yang boleh dihapus lewat dialog Ubah (pin utama tidak). */
  canDelete?: (landmark: Landmark) => boolean;
}

/** Petunjuk di atas peta (menaruh/memindah pin), pesan galat, dan formulir tambah/ubah. */
export function LandmarkEditorUi({ editor, canDelete }: LandmarkEditorUiProps) {
  const { state, error, cancel } = editor;
  const hasForm = state.mode === "create" || state.mode === "edit";

  let hint: string | null = null;
  if (state.mode === "placing") hint = "Klik lokasi pin baru di peta";
  if (state.mode === "moving") hint = `Seret pin “${state.landmark.nama}” ke lokasi barunya, lalu lepas`;

  return (
    <>
      {(hint || (error && !hasForm)) && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-[1000] flex max-w-[calc(100%-6rem)] -translate-x-1/2 flex-col items-center gap-1.5">
          {hint && (
            <div
              role="status"
              className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/80 bg-white/95 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-coffee-900 shadow-lg shadow-black/15 backdrop-blur-md"
            >
              <MapPin className="h-4 w-4 shrink-0 text-primary" />
              <span>{hint}</span>
              <button
                type="button"
                onClick={cancel}
                className="rounded-full bg-primary px-3 py-1.5 text-white hover:bg-primary-hover"
              >
                Batal
              </button>
            </div>
          )}
          {error && !hasForm && (
            <p
              role="alert"
              className="pointer-events-auto rounded-full bg-danger-tint px-4 py-1.5 text-xs font-semibold text-danger-ink shadow-lg shadow-black/15"
            >
              {error}
            </p>
          )}
        </div>
      )}

      {hasForm && <LandmarkFormDialog key={state.mode === "edit" ? state.landmark.id_patokan : "baru"} editor={editor} canDelete={canDelete} />}
    </>
  );
}

function LandmarkFormDialog({ editor, canDelete }: LandmarkEditorUiProps) {
  const { state, error, isSaving, cancel, submitForm, remove } = editor;
  const editing = state.mode === "edit" ? state.landmark : null;

  const [nama, setNama] = useState(editing?.nama ?? "");
  const [kategori, setKategori] = useState<LandmarkCategory>(editing ? categoryInfo(editing.kategori).id : "LAINNYA");
  const [keterangan, setKeterangan] = useState(editing?.keterangan ?? "");
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancel]);

  if (state.mode !== "create" && state.mode !== "edit") return null;
  const coordinates =
    state.mode === "create"
      ? formatCoordinate(state.latitude, state.longitude)
      : formatCoordinate(state.landmark.latitude, state.landmark.longitude);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    submitForm({ nama: nama.trim(), kategori, keterangan: keterangan.trim() });
  };

  const inputClass =
    "w-full rounded-xl border border-border bg-cream-50 px-3.5 py-2 text-sm text-coffee-900 focus:border-primary focus:bg-surface focus:outline-hidden";

  // Dirender ke <body>: peta berada di dalam tumpukan z-index rendah sehingga dialog biasa akan tertutup sidebar.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-coffee-900/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="landmark-dialog-title" className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h3 id="landmark-dialog-title" className="font-heading text-base font-bold text-coffee-900">
            {editing ? "Ubah Patokan" : "Tambah Patokan"}
          </h3>
          <button type="button" onClick={cancel} aria-label="Tutup" className="text-text-muted hover:text-coffee-900">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <MapPin className="h-3.5 w-3.5" />
            Lokasi: {coordinates}
          </p>

          <div>
            <label htmlFor="landmark-nama" className="mb-1 block text-xs font-semibold text-coffee-900">
              Nama tempat <span className="text-danger">*</span>
            </label>
            <input
              id="landmark-nama"
              ref={nameRef}
              type="text"
              required
              maxLength={100}
              placeholder="Contoh: Masjid Al-Ikhlas"
              value={nama}
              onChange={(event) => setNama(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="landmark-kategori" className="mb-1 block text-xs font-semibold text-coffee-900">
              Jenis tempat
            </label>
            <select
              id="landmark-kategori"
              value={kategori}
              onChange={(event) => setKategori(event.target.value as LandmarkCategory)}
              className={inputClass}
            >
              {LANDMARK_CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="landmark-keterangan" className="mb-1 block text-xs font-semibold text-coffee-900">
              Keterangan (opsional)
            </label>
            <textarea
              id="landmark-keterangan"
              rows={3}
              maxLength={300}
              placeholder="Contoh: Di pertigaan, belok kiri menuju kebun"
              value={keterangan}
              onChange={(event) => setKeterangan(event.target.value)}
              className={inputClass}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            {editing && (canDelete?.(editing) ?? true) ? (
              <button
                type="button"
                onClick={() => remove(editing)}
                disabled={isSaving}
                className="flex min-h-10 items-center gap-1.5 rounded-full border border-danger/40 px-4 py-2 text-xs font-bold text-danger hover:bg-danger-tint disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus patokan</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cancel}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted hover:bg-primary-tint"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving || nama.trim() === ""}
                className="flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
