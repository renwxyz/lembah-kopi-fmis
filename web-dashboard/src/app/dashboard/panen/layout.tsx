import { Wheat } from "lucide-react";
import { ComingSoon } from "@/components/ui/coming-soon";
import { PRODUKSI_SEGERA_HADIR } from "@/lib/feature-flags";

export default function PanenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (PRODUKSI_SEGERA_HADIR) {
    return (
      <ComingSoon
        icon={Wheat}
        title="Panen Ceri"
        description="Pencatatan setoran ceri harian dan sortasi petik merah akan tersedia pada tahap pengembangan berikutnya."
      />
    );
  }
  return children;
}
