import { Navbar } from "@/components/navbar";
import { HeroSection } from "@/components/hero-section";
import { AboutSection } from "@/components/about-section";
import { ProductsSection } from "@/components/products-section";
import { ArticlesSection } from "@/components/articles-section";
import { MediaSection } from "@/components/media-section";
import { AgendaSection } from "@/components/agenda-section";
import { GallerySection } from "@/components/gallery-section";
import { LocationSection } from "@/components/location-section";
import { ScrollReveal } from "@/components/scroll-reveal";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { Footer } from "@/components/footer";
import { getPublicHomeData } from "@/lib/api";
import { FALLBACK_SETTINGS } from "@/lib/site-settings";

// Selalu dirender saat dibuka, bukan disimpan sebagai salinan statis (ISR). Konten beranda
// berasal dari CMS: perubahan di dashboard (terutama foto) harus langsung terlihat. Salinan ISR
// 60 detik pernah macet berjam-jam dan menunjuk foto lama yang sudah dihapus dari MinIO (404).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getPublicHomeData();

  // Fallback data default apabila database masih kosong atau baru diinisiasi
  const settings = data?.pengaturan || FALLBACK_SETTINGS;

  const products = data?.produk || [];
  const media = data?.media || [];
  const agenda = data?.agenda || [];
  const gallery = data?.galeri || [];
  const articles = data?.artikel || [];

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1">
        <HeroSection settings={settings} />
        <AboutSection settings={settings} />
        <ProductsSection
          products={products}
          nomorWhatsApp={settings.nomor_whatsapp}
        />
        <ArticlesSection articles={articles} />
        {/* Section Mitra disembunyikan: belum ada data mitra di CMS (DESIGN.md 5.1 butir 4) */}
        <LocationSection alamat={settings.alamat} />
        <MediaSection media={media} />
        <AgendaSection agenda={agenda} />
        <GallerySection gallery={gallery} />
      </main>
      <Footer settings={settings} />
      <WhatsAppFloat
        nomorWhatsApp={settings.nomor_whatsapp}
        judul={settings.hero_judul}
      />
      <ScrollReveal />
    </div>
  );
}

