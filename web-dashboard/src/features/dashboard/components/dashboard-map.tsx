"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { Polygon as LeafletPolygon } from "leaflet";
import { TileLayer, Polygon, Popup, Tooltip, useMap } from "react-leaflet";
import { SafeMapContainer } from "@/components/ui/safe-map-container";
import type { DashboardMapLand } from "@/features/dashboard/types";
import {
  computeSpreadRisks,
  evaluateLand,
  type MapLayerId,
} from "@/features/dashboard/map-layers";
import { DashboardLandDetails } from "@/features/dashboard/components/dashboard-land-details";
import { DashboardMapLayerControl } from "@/features/dashboard/components/dashboard-map-layer-control";
import { useSession } from "@/features/auth/hooks/use-session";
import { useLandmarks } from "@/features/patokan/hooks";
import { useLandmarkEditor } from "@/features/patokan/use-landmark-editor";
import { canDeleteLandmark, canEditLandmarks } from "@/features/patokan/landmark-permissions";
import type { Landmark } from "@/features/patokan/types";
import { LandmarkEditorUi } from "@/features/patokan/components/landmark-editor-ui";
import { LandmarkMarkers, LandmarkPlacementCapture } from "@/features/patokan/components/landmark-markers";
import { MAP_COLORS } from "@/lib/map-colors";
import { GLODOGAN_CENTER } from "@/lib/map-defaults";
import {
  MAP_MAX_ZOOM,
  SATELLITE_ATTRIBUTION,
  SATELLITE_MAX_NATIVE_ZOOM,
  SATELLITE_TILE_URL,
} from "@/lib/map-tiles";

interface DashboardMapProps {
  lands?: DashboardMapLand[];
}

const DEFAULT_CENTER = GLODOGAN_CENTER;

/** Isi poligon: Ringkasan tetap tipis seperti semula, mode berwarna lebih jelas tapi masih tembus pandang. */
function baseFillOpacity(layer: MapLayerId): number {
  return layer === "ringkasan" ? 0.25 : 0.42;
}

function MapAutoBounds({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length > 0) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 17 });
    }
  }, [points, map]);

  return null;
}

export default function DashboardMap({ lands = [] }: DashboardMapProps) {
  const [layer, setLayer] = useState<MapLayerId>("ringkasan");
  const [showLandmarks, setShowLandmarks] = useState(true);

  const { data: landmarks = [] } = useLandmarks();
  const editor = useLandmarkEditor();
  const role = useSession().data?.role;
  const canEdit = canEditLandmarks(role);
  // Admin juga boleh menghapus pin; pin utama (Lembah Kopi) tidak bisa dihapus siapa pun.
  const canDelete = (landmark: Landmark) => canDeleteLandmark(role, landmark.kategori);

  // Convert GeoJSON [lng, lat] coordinates to Leaflet [lat, lng]
  const renderedPolygons = useMemo(() => {
    return lands
      .filter((land) => land.polygon_geom?.coordinates?.[0]?.length)
      .map((land) => {
        const ring = land.polygon_geom!.coordinates[0];
        const positions: [number, number][] = ring.map(([lng, lat]) => [
          lat,
          lng,
        ]);
        return { land, positions };
      });
  }, [lands]);

  const allPoints = useMemo(() => {
    return renderedPolygons.flatMap((p) => p.positions);
  }, [renderedPolygons]);

  const initialCenter = useMemo<[number, number]>(() => {
    if (allPoints.length > 0) {
      return allPoints[0];
    }
    return DEFAULT_CENTER;
  }, [allPoints]);

  // Waktu "sekarang" dibekukan per pembaruan data agar hitungan "N hari lalu" konsisten di seluruh peta.
  const now = useMemo(() => new Date(), [lands]); // eslint-disable-line react-hooks/exhaustive-deps
  const spreadRisks = useMemo(() => computeSpreadRisks(lands), [lands]);

  const evaluations = useMemo(
    () =>
      new Map(
        renderedPolygons.map(({ land }) => [
          land.id_lahan,
          evaluateLand(layer, land, {
            now,
            spreadRisk: spreadRisks.get(land.id_lahan) ?? null,
          }),
        ]),
      ),
    [renderedPolygons, layer, now, spreadRisks],
  );

  const legendCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const evaluation of evaluations.values()) {
      counts[evaluation.key] = (counts[evaluation.key] ?? 0) + 1;
    }
    return counts;
  }, [evaluations]);

  const fillOpacity = baseFillOpacity(layer);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <SafeMapContainer
        center={initialCenter}
        zoom={15}
        minZoom={3}
        maxZoom={MAP_MAX_ZOOM}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          url={SATELLITE_TILE_URL}
          maxZoom={MAP_MAX_ZOOM}
          maxNativeZoom={SATELLITE_MAX_NATIVE_ZOOM}
          attribution={SATELLITE_ATTRIBUTION}
        />

        {allPoints.length > 0 && <MapAutoBounds points={allPoints} />}

        {renderedPolygons.map(({ land, positions }) => {
          const evaluation = evaluations.get(land.id_lahan);
          const color = evaluation?.color ?? MAP_COLORS.primary;
          const spreadRisk = spreadRisks.get(land.id_lahan) ?? null;
          const details = (
            <DashboardLandDetails
              land={land}
              layer={layer}
              spreadRisk={spreadRisk}
              now={now}
            />
          );

          return (
            <Fragment key={land.id_lahan}>
              <Polygon positions={positions} interactive={false} pathOptions={{ color: MAP_COLORS.surface, weight: 5, opacity: 0.85, fill: false }} />
              <Polygon
                positions={positions}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity,
                  weight: 2,
                  dashArray: evaluation?.dashed ? "6 5" : undefined,
                }}
                eventHandlers={{
                  mouseover: (event) =>
                    (event.target as LeafletPolygon).setStyle({
                      fillOpacity: Math.min(fillOpacity + 0.22, 0.75),
                      weight: 3,
                    }),
                  mouseout: (event) =>
                    (event.target as LeafletPolygon).setStyle({
                      fillOpacity,
                      weight: 2,
                    }),
                }}
              >
                {/* direction "auto": tooltip tinggi, jadi diletakkan di samping kursor agar tidak terpotong tepi atas peta */}
                <Tooltip sticky direction="auto" offset={[14, 0]} opacity={1} className="lk-land-tooltip">
                  {details}
                </Tooltip>

                <Popup>{details}</Popup>
              </Polygon>
            </Fragment>
          );
        })}

        <LandmarkPlacementCapture
          active={editor.state.mode === "placing"}
          onPick={editor.placeAt}
        />
        {showLandmarks && (
          <LandmarkMarkers
            landmarks={landmarks}
            movingId={editor.state.mode === "moving" ? editor.state.landmark.id_patokan : null}
            onEdit={canEdit ? editor.startEdit : undefined}
            onMove={canEdit ? editor.startMove : undefined}
            onMoved={canEdit ? editor.finishMove : undefined}
            onDelete={canEdit ? editor.remove : undefined}
            canDelete={canDelete}
          />
        )}
      </SafeMapContainer>

      <DashboardMapLayerControl
        active={layer}
        onChange={setLayer}
        counts={legendCounts}
        totalLands={renderedPolygons.length}
        landmarks={{
          visible: showLandmarks,
          onToggle: () => setShowLandmarks((visible) => !visible),
          canAdd: canEdit,
          isPlacing: editor.state.mode === "placing",
          onStartAdd: () => {
            setShowLandmarks(true);
            editor.startPlacing();
          },
          onCancelAdd: editor.cancel,
        }}
      />

      <LandmarkEditorUi editor={editor} canDelete={canDelete} />
    </div>
  );
}
