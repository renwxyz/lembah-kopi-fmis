"use client";

import { useMemo } from "react";
import { Polygon, CircleMarker, Tooltip, TileLayer } from "react-leaflet";
import { MapPin } from "lucide-react";
import { SafeMapContainer } from "@/components/ui/safe-map-container";
import { geoJsonPolygonToLatLngs, calculatePolygonCentroid } from "@/lib/gis";
import type { Lahan } from "../types";
import { MAP_COLORS } from "@/lib/map-colors";
import { GLODOGAN_CENTER } from "@/lib/map-defaults";
import {
  MAP_MAX_ZOOM,
  SATELLITE_MAX_NATIVE_ZOOM,
  SATELLITE_TILE_URL,
} from "@/lib/map-tiles";

export interface LahanPolygonMiniMapProps {
  lahan: Lahan;
}

export default function LahanPolygonMiniMap({ lahan }: LahanPolygonMiniMapProps) {
  const polygonCoords = useMemo(() => {
    if (!lahan.polygon_geom) return [];
    return geoJsonPolygonToLatLngs(lahan.polygon_geom);
  }, [lahan.polygon_geom]);

  const centroid = useMemo(() => {
    if (polygonCoords.length >= 3) {
      const calculated = calculatePolygonCentroid(polygonCoords);
      if (calculated) return calculated;
    }
    if (lahan.latitude != null && lahan.longitude != null) {
      return [lahan.latitude, lahan.longitude] as [number, number];
    }
    return GLODOGAN_CENTER;
  }, [polygonCoords, lahan.latitude, lahan.longitude]);

  return (
    <div className="relative h-64 sm:h-72 w-full overflow-hidden rounded-xl bg-primary-tint border border-border [&_.leaflet-container]:!rounded-none">
      <SafeMapContainer
        center={centroid}
        zoom={17}
        minZoom={4}
        maxZoom={MAP_MAX_ZOOM}
        scrollWheelZoom={false}
        zoomControl={false}
        attributionControl={false}
        className="h-full w-full !rounded-none"
      >
        <TileLayer
          url={SATELLITE_TILE_URL}
          maxZoom={MAP_MAX_ZOOM}
          maxNativeZoom={SATELLITE_MAX_NATIVE_ZOOM}
        />

        {polygonCoords.length >= 3 && (
          <Polygon positions={polygonCoords} interactive={false} pathOptions={{ color: MAP_COLORS.surface, weight: 5, opacity: 0.85, fill: false }} />
        )}

        {polygonCoords.length >= 3 && (
          <Polygon
            positions={polygonCoords}
            pathOptions={{
              color: MAP_COLORS.primary,
              fillColor: MAP_COLORS.primary,
              fillOpacity: 0.25,
              weight: 2.5,
            }}
          >
            <Tooltip sticky direction="top">
              <span className="font-semibold text-xs">{lahan.nama_petak}</span>
              <br />
              <span className="text-[10px] text-muted-foreground">{lahan.dusun}</span>
            </Tooltip>
          </Polygon>
        )}

        <CircleMarker
          center={centroid}
          radius={7}
          pathOptions={{
            color: MAP_COLORS.surface,
            fillColor: MAP_COLORS.primary,
            fillOpacity: 1,
            weight: 2.5,
          }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <span className="text-xs font-semibold">Titik Centroid Lahan</span>
          </Tooltip>
        </CircleMarker>
      </SafeMapContainer>

      {/* Floating Info Overlay */}
      <div className="absolute top-3 left-3 z-[1000] flex items-center gap-1.5 rounded-full bg-primary/85 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm backdrop-blur-md min-h-10">
        <MapPin className="h-3.5 w-3.5 text-sage-300" />
        <span>
          {polygonCoords.length >= 3
            ? "Batas Polygon Terplot"
            : "Titik Koordinat Dasar (Belum Diplot Polygon)"}
        </span>
      </div>

      <div className="absolute bottom-2.5 right-3 z-[1000] pointer-events-none rounded bg-coffee-900/40 px-2 py-0.5 text-[10px] font-medium text-white/70 backdrop-blur-sm">
        Esri World Imagery
      </div>
    </div>
  );
}

