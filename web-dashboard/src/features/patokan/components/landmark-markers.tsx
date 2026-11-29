"use client";

import { useEffect, useMemo, useState } from "react";
import { Control, divIcon } from "leaflet";
import { Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { ExternalLink, Navigation } from "lucide-react";
import {
  LABEL_MIN_ZOOM,
  OSM_ATTRIBUTION,
  categoryInfo,
  formatCoordinate,
  googleDirectionsUrl,
  googleMapsUrl,
  isOsmLandmark,
  osmObjectUrl,
  pinGeometry,
  pinHtml,
  shouldShowPin,
} from "@/features/patokan/landmark-pins";
import type { Landmark } from "@/features/patokan/types";

interface LandmarkMarkersProps {
  landmarks: Landmark[];
  /** false: hanya gambar pin dan label (dipakai saat menggambar lahan agar klik tidak terhalang). */
  interactive?: boolean;
  /** Pin yang sedang boleh diseret. */
  movingId?: string | null;
  /** Bila diisi, popup menampilkan tombol Ubah / Pindahkan (dan Hapus bila onDelete ada). */
  onEdit?: (landmark: Landmark) => void;
  onMove?: (landmark: Landmark) => void;
  onMoved?: (landmark: Landmark, latitude: number, longitude: number) => void;
  onDelete?: (landmark: Landmark) => void;
  /** Menentukan pin mana yang boleh dihapus (mis. pin utama tidak); bila kosong semua pin boleh. */
  canDelete?: (landmark: Landmark) => boolean;
}

const popupButton =
  "rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-coffee-900 hover:bg-primary-tint";

/** Pin bernama seperti di Google Maps. Label pin biasa baru tampil dari zoom LABEL_MIN_ZOOM. */
export function LandmarkMarkers({
  landmarks,
  interactive = true,
  movingId = null,
  onEdit,
  onMove,
  onMoved,
  onDelete,
  canDelete,
}: LandmarkMarkersProps) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  const labelsOn = zoom >= LABEL_MIN_ZOOM;

  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  // Lisensi OpenStreetMap: sumber harus tampil selama pin hasil impornya ada di peta.
  const hasOsmLandmarks = useMemo(() => landmarks.some((landmark) => isOsmLandmark(landmark.id_patokan)), [landmarks]);
  useEffect(() => {
    if (!hasOsmLandmarks) return;
    // Peta gambar lahan mematikan attributionControl; pasang kontrol sendiri hanya bila belum ada.
    const existing: Control.Attribution | undefined = map.attributionControl;
    const own = existing ? null : new Control.Attribution({ prefix: false }).addTo(map);
    const control = existing ?? own;
    control?.addAttribution(OSM_ATTRIBUTION);
    return () => {
      control?.removeAttribution(OSM_ATTRIBUTION);
      own?.remove();
    };
  }, [map, hasOsmLandmarks]);

  const icons = useMemo(
    () =>
      new Map(
        landmarks.map((landmark) => {
          const { width, height } = pinGeometry(landmark.kategori);
          const showLabel = landmark.kategori === "UTAMA" || labelsOn;
          return [
            landmark.id_patokan,
            divIcon({
              className: "lk-landmark",
              html: pinHtml(landmark.nama, landmark.kategori, showLabel),
              iconSize: [width, height],
              iconAnchor: [width / 2, height],
              popupAnchor: [0, -height + 6],
            }),
          ] as const;
        }),
      ),
    [landmarks, labelsOn],
  );

  // Pin yang sedang dipindahkan tetap tampil walau peta di-zoom jauh, agar tidak hilang di tengah seretan.
  const visibleLandmarks = landmarks.filter(
    (landmark) => landmark.id_patokan === movingId || shouldShowPin(landmark.kategori, zoom),
  );

  return (
    <>
      {visibleLandmarks.map((landmark) => {
        const isMoving = movingId === landmark.id_patokan;
        const category = categoryInfo(landmark.kategori);
        const osmUrl = osmObjectUrl(landmark.id_patokan);
        return (
          <Marker
            key={landmark.id_patokan}
            position={[landmark.latitude, landmark.longitude]}
            icon={icons.get(landmark.id_patokan)}
            title={landmark.nama}
            alt={landmark.nama}
            interactive={interactive}
            keyboard={interactive}
            draggable={isMoving}
            zIndexOffset={landmark.kategori === "UTAMA" ? 1000 : 0}
            eventHandlers={
              onMoved
                ? {
                    dragend: (event) => {
                      const { lat, lng } = (event.target as { getLatLng(): { lat: number; lng: number } }).getLatLng();
                      onMoved(landmark, lat, lng);
                    },
                  }
                : undefined
            }
          >
            {interactive && (
              <Popup>
                <div className="w-56 space-y-2 text-xs text-coffee-900">
                  <div>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: category.color }}
                    >
                      {category.label}
                    </span>
                    <h3 className="mt-1 font-heading text-sm font-bold">{landmark.nama}</h3>
                    {landmark.keterangan && <p className="mt-0.5 text-text-muted">{landmark.keterangan}</p>}
                    <p className="mt-1 text-[11px] text-text-muted">
                      {formatCoordinate(landmark.latitude, landmark.longitude)}
                    </p>
                    {osmUrl && (
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        Sumber data:{" "}
                        <a href={osmUrl} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                          OpenStreetMap
                        </a>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold">
                    <a
                      href={googleMapsUrl(landmark.latitude, landmark.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Buka di Google Maps
                    </a>
                    <a
                      href={googleDirectionsUrl(landmark.latitude, landmark.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <Navigation className="h-3 w-3" /> Petunjuk arah
                    </a>
                  </div>

                  {(onEdit || onMove || (onDelete && (canDelete?.(landmark) ?? true))) && (
                    <div className="flex flex-wrap gap-1.5 border-t border-border pt-2">
                      {onEdit && (
                        <button
                          type="button"
                          className={popupButton}
                          onClick={() => {
                            map.closePopup();
                            onEdit(landmark);
                          }}
                        >
                          Ubah
                        </button>
                      )}
                      {onMove && (
                        <button
                          type="button"
                          className={popupButton}
                          onClick={() => {
                            map.closePopup();
                            onMove(landmark);
                          }}
                        >
                          Pindahkan
                        </button>
                      )}
                      {onDelete && (canDelete?.(landmark) ?? true) && (
                        <button
                          type="button"
                          className={`${popupButton} text-danger hover:bg-danger-tint`}
                          onClick={() => {
                            map.closePopup();
                            onDelete(landmark);
                          }}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </Popup>
            )}
          </Marker>
        );
      })}
    </>
  );
}

/** Menangkap klik di peta untuk menaruh pin baru, dan mengubah kursor menjadi crosshair. */
export function LandmarkPlacementCapture({
  active,
  onPick,
}: {
  active: boolean;
  onPick: (latitude: number, longitude: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    click(event) {
      if (!active) return;
      map.closePopup();
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });

  useEffect(() => {
    const container = map.getContainer();
    container.style.cursor = active ? "crosshair" : "";
    return () => {
      container.style.cursor = "";
    };
  }, [active, map]);

  return null;
}
