"use client";

import { Activity, Bug, Droplets, LayoutList, MapPin, Plus, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LEGENDS, type MapLayerId } from "@/features/dashboard/map-layers";

interface LayerOption {
  id: MapLayerId;
  label: string;
  title: string;
  icon: LucideIcon;
  hint: string;
}

const LAYERS: LayerOption[] = [
  {
    id: "ringkasan",
    label: "Ringkasan",
    title: "Ringkasan",
    icon: LayoutList,
    hint: "Arahkan kursor ke lahan (atau ketuk di layar sentuh) untuk melihat ringkasan lengkapnya.",
  },
  {
    id: "hama",
    label: "Hama",
    title: "Hama & Penyakit",
    icon: Bug,
    hint: "Warna menunjukkan serangan aktif terparah di tiap lahan.",
  },
  {
    id: "pemupukan",
    label: "Pemupukan",
    title: "Riwayat Pemupukan",
    icon: Droplets,
    hint: "Warna menunjukkan berapa lama sejak pemupukan terakhir.",
  },
  {
    id: "tanah",
    label: "Tanah",
    title: "Kondisi Tanah",
    icon: Activity,
    hint: "Warna menunjukkan pH dari pengukuran tanah terakhir.",
  },
];

export interface LandmarkControls {
  visible: boolean;
  onToggle: () => void;
  /** Hanya admin yang boleh menambah patokan. */
  canAdd: boolean;
  /** true saat menunggu klik lokasi pin baru di peta. */
  isPlacing: boolean;
  onStartAdd: () => void;
  onCancelAdd: () => void;
}

interface DashboardMapLayerControlProps {
  active: MapLayerId;
  onChange: (layer: MapLayerId) => void;
  /** Jumlah lahan per kategori legenda pada mode aktif. */
  counts: Record<string, number>;
  totalLands: number;
  landmarks?: LandmarkControls;
}

const sideButton =
  "flex h-10 items-center justify-center gap-2 rounded-full border px-3 text-xs font-semibold shadow-lg shadow-black/15 backdrop-blur-md transition-colors sm:w-36 sm:justify-start sm:px-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/** Tombol pemilih lapisan highlight di sisi kanan peta, beserta legendanya. */
export function DashboardMapLayerControl({
  active,
  onChange,
  counts,
  totalLands,
  landmarks,
}: DashboardMapLayerControlProps) {
  const current = LAYERS.find((layer) => layer.id === active) ?? LAYERS[0];
  const legend = LEGENDS[active];

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-[1000] flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-2">
      <div
        role="group"
        aria-label="Lapisan highlight peta"
        className="pointer-events-auto flex flex-col gap-1.5"
      >
        {LAYERS.map((layer) => {
          const isActive = layer.id === active;
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => onChange(layer.id)}
              aria-pressed={isActive}
              aria-label={layer.title}
              title={layer.title}
              className={cn(
                "flex h-10 items-center justify-center gap-2 rounded-full border px-3 text-xs font-semibold shadow-lg shadow-black/15 backdrop-blur-md transition-colors sm:w-36 sm:justify-start sm:px-3.5",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                isActive
                  ? "border-primary bg-primary text-white"
                  : "border-white/80 bg-white/95 text-foreground hover:bg-white",
              )}
            >
              <layer.icon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{layer.label}</span>
            </button>
          );
        })}
      </div>

      {landmarks && (
        <div
          role="group"
          aria-label="Titik patokan"
          className="pointer-events-auto flex flex-col gap-1.5"
        >
          <button
            type="button"
            onClick={landmarks.onToggle}
            aria-pressed={landmarks.visible}
            aria-label="Tampilkan titik patokan"
            title="Tampilkan atau sembunyikan titik patokan"
            className={cn(
              sideButton,
              landmarks.visible
                ? "border-primary bg-primary text-white"
                : "border-white/80 bg-white/95 text-foreground hover:bg-white",
            )}
          >
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Patokan</span>
          </button>

          {landmarks.canAdd && (
            <button
              type="button"
              onClick={landmarks.isPlacing ? landmarks.onCancelAdd : landmarks.onStartAdd}
              aria-pressed={landmarks.isPlacing}
              aria-label={landmarks.isPlacing ? "Batalkan penambahan patokan" : "Tambah patokan"}
              title={landmarks.isPlacing ? "Batalkan" : "Tambah titik patokan baru di peta"}
              className={cn(
                sideButton,
                landmarks.isPlacing
                  ? "border-danger bg-danger-tint text-danger-ink"
                  : "border-white/80 bg-white/95 text-foreground hover:bg-white",
              )}
            >
              {landmarks.isPlacing ? <X className="h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0" />}
              <span className="hidden sm:inline">{landmarks.isPlacing ? "Batal" : "Tambah"}</span>
            </button>
          )}
        </div>
      )}

      <div className="pointer-events-auto w-52 rounded-2xl border border-white/80 bg-white/95 p-3 shadow-lg shadow-black/15 backdrop-blur-md sm:w-56">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          {current.title}
        </p>
        <ul className="mt-2 space-y-1.5">
          {legend.map((item) => (
            <li key={item.key} className="flex items-center gap-2 text-xs text-coffee-900">
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 rounded-sm border-2"
                style={{
                  borderColor: item.color,
                  backgroundColor: `${item.color}66`,
                  borderStyle: item.dashed ? "dashed" : "solid",
                }}
              />
              <span className="flex-1 leading-tight">{item.label}</span>
              <span className="tabular-nums font-semibold text-text-muted">
                {active === "ringkasan" ? totalLands : (counts[item.key] ?? 0)}
              </span>
            </li>
          ))}
        </ul>
        {active === "ringkasan" && (
          <p className="mt-2.5 border-t border-border pt-2 text-[11px] leading-snug text-text-muted">
            {current.hint}
          </p>
        )}
      </div>
    </div>
  );
}
