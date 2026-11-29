import { Layers } from "lucide-react";
import { ComingSoon } from "@/components/ui/coming-soon";
import { PRODUKSI_SEGERA_HADIR } from "@/lib/feature-flags";

export default function BatchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (PRODUKSI_SEGERA_HADIR) {
    return (
      <ComingSoon
        icon={Layers}
        title="Pascaproses & Batch"
        description="Pelacakan tahap pengolahan ceri menjadi green bean (fermentasi, penjemuran, rendemen) akan tersedia pada tahap pengembangan berikutnya."
      />
    );
  }
  return children;
}
