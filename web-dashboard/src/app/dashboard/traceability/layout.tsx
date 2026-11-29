import { QrCode } from "lucide-react";
import { ComingSoon } from "@/components/ui/coming-soon";
import { PRODUKSI_SEGERA_HADIR } from "@/lib/feature-flags";

export default function TraceabilityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (PRODUKSI_SEGERA_HADIR) {
    return (
      <ComingSoon
        icon={QrCode}
        title="Traceability"
        description="Penelusuran asal lahan sebuah batch kopi lewat kode QR akan tersedia setelah fitur panen dan pascaproses selesai."
      />
    );
  }
  return children;
}
