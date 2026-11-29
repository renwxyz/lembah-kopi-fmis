import type { SiteSettings } from "@/types";

/**
 * Pengaturan cadangan bila database CMS masih kosong atau API tidak terjangkau.
 * Alamat hanya boleh berasal dari CMS; kosong = blok Lokasi disembunyikan.
 */
export const FALLBACK_SETTINGS: SiteSettings = {
  hero_judul: "Kelompok Tani Lembah Kopi",
  hero_slogan: "Cita Rasa Kopi Murni dari Lereng Desa Glodogan",
  nomor_whatsapp: "",
  about_cerita:
    "Kelompok Tani Lembah Kopi di Desa Glodogan didedikasikan untuk membudidayakan kopi berkualitas dengan praktik pertanian ramah lingkungan dan pascapanen yang presisi.",
  about_nilai: [
    {
      judul: "Petik Merah Optimal",
      deskripsi: "Memastikan kematangan biji kopi pada tingkat manis dan aroma terbaik.",
    },
    {
      judul: "Pemberdayaan Warga",
      deskripsi: "Kolaborasi aktif antarpetani lokal untuk kemandirian ekonomi desa.",
    },
    {
      judul: "Konservasi Lahan",
      deskripsi: "Menjaga keseimbangan ekosistem tanah dan resapan air di desa.",
    },
  ],
  alamat: "",
  instagram_url: "",
  youtube_url: "",
  facebook_url: "",
  tiktok_url: "",
};
