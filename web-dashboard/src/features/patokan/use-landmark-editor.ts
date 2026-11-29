"use client";

import { useCallback, useState } from "react";
import { categoryInfo, type LandmarkCategory } from "./landmark-pins";
import { useCreateLandmark, useDeleteLandmark, useUpdateLandmark } from "./hooks";
import type { Landmark, LandmarkInput } from "./types";

/** Tahap kerja penyuntingan patokan di peta. */
export type LandmarkEditorState =
  | { mode: "idle" }
  /** Menunggu pengguna mengklik lokasi pin baru di peta. */
  | { mode: "placing" }
  /** Formulir pin baru sudah memiliki koordinat. */
  | { mode: "create"; latitude: number; longitude: number }
  | { mode: "edit"; landmark: Landmark }
  /** Pin boleh diseret ke lokasi baru; tersimpan saat dilepas. */
  | { mode: "moving"; landmark: Landmark };

export interface LandmarkFormValues {
  nama: string;
  kategori: LandmarkCategory;
  keterangan: string;
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Terjadi kesalahan. Coba lagi.";
}

function toInput(landmark: Landmark, latitude: number, longitude: number): LandmarkInput {
  return {
    nama: landmark.nama,
    kategori: categoryInfo(landmark.kategori).id,
    latitude,
    longitude,
    keterangan: landmark.keterangan,
  };
}

export function useLandmarkEditor() {
  const [state, setState] = useState<LandmarkEditorState>({ mode: "idle" });
  const [error, setError] = useState<string | null>(null);
  const createMutation = useCreateLandmark();
  const updateMutation = useUpdateLandmark();
  const deleteMutation = useDeleteLandmark();

  const cancel = useCallback(() => {
    setError(null);
    setState({ mode: "idle" });
  }, []);

  const startPlacing = useCallback(() => {
    setError(null);
    setState({ mode: "placing" });
  }, []);

  const placeAt = useCallback((latitude: number, longitude: number) => {
    setState({ mode: "create", latitude, longitude });
  }, []);

  const startEdit = useCallback((landmark: Landmark) => {
    setError(null);
    setState({ mode: "edit", landmark });
  }, []);

  const startMove = useCallback((landmark: Landmark) => {
    setError(null);
    setState({ mode: "moving", landmark });
  }, []);

  const submitForm = useCallback(
    (values: LandmarkFormValues) => {
      setError(null);
      if (state.mode === "create") {
        createMutation.mutate(
          { ...values, latitude: state.latitude, longitude: state.longitude },
          { onSuccess: () => setState({ mode: "idle" }), onError: (e) => setError(messageOf(e)) },
        );
      } else if (state.mode === "edit") {
        const { landmark } = state;
        updateMutation.mutate(
          { id: landmark.id_patokan, input: { ...values, latitude: landmark.latitude, longitude: landmark.longitude } },
          { onSuccess: () => setState({ mode: "idle" }), onError: (e) => setError(messageOf(e)) },
        );
      }
    },
    [state, createMutation, updateMutation],
  );

  const finishMove = useCallback(
    (landmark: Landmark, latitude: number, longitude: number) => {
      setError(null);
      updateMutation.mutate(
        { id: landmark.id_patokan, input: toInput(landmark, latitude, longitude) },
        { onSuccess: () => setState({ mode: "idle" }), onError: (e) => setError(messageOf(e)) },
      );
    },
    [updateMutation],
  );

  const remove = useCallback(
    (landmark: Landmark) => {
      if (!confirm(`Hapus patokan "${landmark.nama}" dari peta?`)) return;
      setError(null);
      // Saat dihapus dari dialog Ubah, dialog ikut tertutup (dari popup, state sudah idle).
      deleteMutation.mutate(landmark.id_patokan, {
        onSuccess: () => setState({ mode: "idle" }),
        onError: (e) => setError(messageOf(e)),
      });
    },
    [deleteMutation],
  );

  return {
    state,
    error,
    isSaving: createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    cancel,
    startPlacing,
    placeAt,
    startEdit,
    startMove,
    submitForm,
    finishMove,
    remove,
  };
}

export type LandmarkEditor = ReturnType<typeof useLandmarkEditor>;
