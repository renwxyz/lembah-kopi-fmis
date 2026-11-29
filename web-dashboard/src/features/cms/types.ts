export interface CommunityValue {
  judul: string;
  deskripsi: string;
}

export interface SiteSettings {
  hero_judul: string;
  hero_slogan: string;
  hero_foto_key?: string;
  hero_foto_url?: string;
  nomor_whatsapp: string;
  about_cerita: string;
  about_nilai: CommunityValue[];
  alamat: string;
  instagram_url: string;
  youtube_url: string;
  facebook_url: string;
  tiktok_url: string;
  updated_at?: string;
}

export interface CoffeeProduct {
  id_produk: string;
  nama: string;
  varietas: "ARABIKA" | "ROBUSTA" | "LIBERIKA" | "EXCELSA";
  proses: "NATURAL" | "HONEY" | "FULL_WASHED" | "SEMI_WASHED" | "WET_HULLED";
  foto_key?: string;
  foto_url?: string;
  status_ketersediaan: "TERSEDIA" | "TERBATAS" | "HABIS";
  created_at?: string;
  updated_at?: string;
}

export interface MediaEmbed {
  id_media: string;
  tipe: "YOUTUBE" | "INSTAGRAM";
  url: string;
  external_id: string;
  embed_url: string;
  tampil: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Agenda {
  id_agenda: string;
  judul: string;
  tanggal: string; // YYYY-MM-DD
  keterangan: string;
  created_at?: string;
  updated_at?: string;
}

export interface GalleryPhoto {
  id_foto: string;
  foto_key: string;
  foto_url?: string;
  keterangan: string;
  urutan: number;
  created_at?: string;
  updated_at?: string;
}

export type CmsImageFolder = "hero" | "produk" | "galeri" | "artikel";

export interface UploadedImage {
  key: string;
  url: string;
}

export type ArticleStatus = "DRAF" | "TERBIT";
export type ArticleBlockType = "paragraf" | "subjudul" | "gambar";

/** Satu blok isi artikel: teks dipakai paragraf/subjudul; foto_key + keterangan oleh gambar. */
export interface ArticleBlock {
  tipe: ArticleBlockType;
  teks?: string;
  foto_key?: string;
  foto_url?: string;
  keterangan?: string;
}

/** Data kartu artikel (tanpa isi). */
export interface ArticleSummary {
  id_artikel: string;
  slug: string;
  /** true setelah artikel pertama kali terbit: alamat tidak berubah lagi. */
  slug_dikunci?: boolean;
  judul: string;
  ringkasan: string;
  header_foto_key?: string;
  header_foto_url?: string;
  status: ArticleStatus;
  tanggal_terbit: string; // YYYY-MM-DD
  updated_at?: string;
}

export interface Article extends ArticleSummary {
  isi: ArticleBlock[];
  created_at?: string;
}

/** Badan POST/PUT /cms/artikel. Server menolak field lain (slug dibuat server). */
export interface ArticleInput {
  judul: string;
  ringkasan: string;
  header_foto_key: string;
  isi: ArticleBlock[];
  status: ArticleStatus;
  tanggal_terbit: string;
}
