import type { LandmarkCategory } from "./landmark-pins";

export interface Landmark {
  id_patokan: string;
  nama: string;
  kategori: LandmarkCategory | string;
  latitude: number;
  longitude: number;
  keterangan: string;
  created_at?: string;
  updated_at?: string;
}

export interface LandmarkInput {
  nama: string;
  kategori: LandmarkCategory;
  latitude: number;
  longitude: number;
  keterangan: string;
}
