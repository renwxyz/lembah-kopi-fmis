"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, UploadCloud, X } from "lucide-react";
import { useUploadCmsImage } from "../hooks";
import type { CmsImageFolder } from "../types";
import {
  ACCEPT_ATTRIBUTE,
  dragHasFiles,
  pickDroppedFile,
  validateImageFile,
} from "../image-upload";

interface ImageUploadFieldProps {
  label: string;
  folder: CmsImageFolder;
  currentKey?: string;
  currentUrl?: string;
  onSuccess: (key: string, url: string) => void;
  onRemove?: () => void;
  /** Dipanggil true saat unggahan mulai dan false saat selesai/gagal (mis. untuk menahan tombol Simpan). */
  onUploadingChange?: (uploading: boolean) => void;
  required?: boolean;
}

const uploadButtonClass =
  "flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl border border-border bg-surface text-xs font-semibold text-coffee-900 hover:bg-primary-tint transition shadow-xs";

export function ImageUploadField({
  label,
  folder,
  currentKey,
  currentUrl,
  onSuccess,
  onRemove,
  onUploadingChange,
  required = false,
}: ImageUploadFieldProps) {
  // Dua input terpisah: "capture" memaksa kamera di sebagian HP Android, sehingga galeri tidak bisa dipilih.
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  // dragenter/dragleave juga terpicu oleh tiap elemen anak; hitungan ini mencegah kotak berkedip.
  const dragDepth = useRef(0);

  const previewUrl = uploadedPreviewUrl ?? (currentUrl || null);

  const uploadMutation = useUploadCmsImage();
  const isUploading = uploadMutation.isPending;

  useEffect(() => {
    if (!isUploading) return;
    onUploadingChange?.(true);
    return () => onUploadingChange?.(false);
  }, [isUploading, onUploadingChange]);

  // Foto yang dilepas di luar kotak akan dibuka browser dan formulir yang sedang diisi hilang.
  // Selama kolom foto tampil, seretan berkas di luar kotak ditolak (kursor menunjukkan "dilarang").
  useEffect(() => {
    const blockStrayFileDrop = (event: DragEvent) => {
      if (!dragHasFiles(event.dataTransfer?.types)) return;
      event.preventDefault();
      if (event.type === "dragover" && event.dataTransfer) event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", blockStrayFileDrop);
    window.addEventListener("drop", blockStrayFileDrop);
    return () => {
      window.removeEventListener("dragover", blockStrayFileDrop);
      window.removeEventListener("drop", blockStrayFileDrop);
    };
  }, []);

  /** Dipakai bersama oleh tombol "Pilih Foto" dan seret-lepas, jadi aturannya selalu sama. */
  const uploadFile = (file: File, ignoredCount = 0) => {
    const problem = validateImageFile(file);
    if (problem) {
      setErrorMsg(problem);
      return;
    }

    setErrorMsg(
      ignoredCount > 0
        ? `Kolom ini hanya menerima satu foto. Foto pertama dipakai, ${ignoredCount} lainnya diabaikan.`
        : null,
    );

    uploadMutation.mutate(
      { folder, file },
      {
        onSuccess: (data) => {
          setUploadedPreviewUrl(data.url);
          onSuccess(data.key, data.url);
        },
        onError: (err: unknown) => {
          setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah foto");
        },
      },
    );
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Dikosongkan agar foto yang sama bisa dipilih lagi (misalnya setelah galat).
    event.target.value = "";
    if (!file) return;
    uploadFile(file);
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!dragHasFiles(event.dataTransfer.types)) return;
    event.preventDefault();
    dragDepth.current += 1;
    if (!isUploading) setIsDragging(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!dragHasFiles(event.dataTransfer.types)) return;
    event.preventDefault();
    // Dihentikan di sini agar penjaga di window tidak menimpa dropEffect.
    event.stopPropagation();
    event.dataTransfer.dropEffect = isUploading ? "none" : "copy";
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!dragHasFiles(event.dataTransfer.types)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (!dragHasFiles(event.dataTransfer.types)) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);
    if (isUploading) return;

    const { file, ignored } = pickDroppedFile(Array.from(event.dataTransfer.files));
    if (file) uploadFile(file, ignored);
  };

  const handleClear = () => {
    setUploadedPreviewUrl(null);
    if (galleryInputRef.current) galleryInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (onRemove) onRemove();
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-coffee-900">
          {label} {required && <span className="text-danger">*</span>}
        </label>
        {currentKey && (
          <span className="text-[10px] text-text-muted font-mono truncate max-w-[150px]">
            {currentKey}
          </span>
        )}
      </div>

      <div
        data-testid="image-dropzone"
        data-dragging={isDragging}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border-2 border-dashed p-3 transition-colors ${
          isDragging ? "border-primary bg-primary-tint" : "border-border"
        }`}
      >
        {previewUrl ? (
          <div className="relative group w-32 h-32 rounded-xl overflow-hidden border border-border bg-cream-50 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Preview"
              className="w-full h-full object-cover"
            />
            {onRemove && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute top-1 right-1 bg-danger text-white p-1 rounded-full shadow hover:bg-danger transition"
                title="Hapus foto"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="w-32 h-32 rounded-xl border border-border bg-cream-50 flex flex-col items-center justify-center text-text-muted shrink-0">
            <ImageIcon className="w-8 h-8 stroke-[1.5] mb-1 text-text-muted" />
            <span className="text-[10px]">Belum ada foto</span>
          </div>
        )}

        <div className="flex-1 space-y-2 w-full">
          <input
            ref={galleryInputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="hidden"
            onChange={handleFileSelect}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            capture="environment"
            className="hidden"
            onChange={handleFileSelect}
          />

          {isUploading ? (
            <div
              role="status"
              className="flex w-full items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-coffee-900 sm:w-auto"
            >
              <Loader2 className="w-4 h-4 animate-spin text-coffee-900" />
              <span>Mengompres & Mengunggah...</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => galleryInputRef.current?.click()} className={uploadButtonClass}>
                <ImageIcon className="w-4 h-4 text-text-muted" />
                <span>Pilih Foto dari Galeri / Berkas</span>
              </button>
              <button type="button" onClick={() => cameraInputRef.current?.click()} className={uploadButtonClass}>
                <Camera className="w-4 h-4 text-text-muted" />
                <span>Ambil Foto dengan Kamera</span>
              </button>
            </div>
          )}

          <p className="text-[11px] text-text-muted">
            Atau seret foto dari komputer dan lepas di kotak ini.
          </p>
          <p className="text-[11px] text-text-muted">
            Maks. 10 MB (JPG/PNG). Foto otomatis dikompres ke format WebP berkualitas tinggi di server.
          </p>

          {errorMsg && (
            <p role="alert" className="text-[11px] font-medium text-danger">{errorMsg}</p>
          )}
        </div>

        {isDragging && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl bg-primary-tint/95 text-primary"
          >
            <UploadCloud className="w-8 h-8" />
            <span className="text-sm font-semibold">Lepaskan foto di sini</span>
          </div>
        )}
      </div>
    </div>
  );
}
