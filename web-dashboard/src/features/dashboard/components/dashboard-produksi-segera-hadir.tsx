import { Clock, Layers, QrCode, Wheat } from "lucide-react";

const upcomingModules = [
  {
    icon: Wheat,
    name: "Panen Ceri",
    desc: "Setoran ceri harian dan sortasi petik merah",
  },
  {
    icon: Layers,
    name: "Pascaproses & Batch",
    desc: "Fermentasi, penjemuran, dan rendemen green bean",
  },
  {
    icon: QrCode,
    name: "Traceability",
    desc: "Penelusuran asal lahan lewat kode QR",
  },
];

/** Pengganti widget batch dan setoran panen selama fitur produksi belum dirilis. */
export function DashboardProduksiSegeraHadir() {
  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-border bg-surface p-6 lg:col-span-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-coffee-900">
            Produksi & Pascapanen
          </h2>
          <p className="text-xs text-text-muted">
            Modul berikut sedang disiapkan dan akan tersedia pada tahap berikutnya.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-tint px-3 py-1 text-xs font-bold uppercase tracking-wider text-warning-ink">
          <Clock className="h-3.5 w-3.5" />
          Segera Hadir
        </span>
      </div>

      <ul className="grid gap-3 sm:grid-cols-3">
        {upcomingModules.map((module) => (
          <li
            key={module.name}
            className="flex flex-col gap-2 rounded-xl bg-cream-50 p-4"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-tint text-primary">
              <module.icon className="h-4 w-4" />
            </span>
            <p className="text-sm font-semibold text-coffee-900">{module.name}</p>
            <p className="text-xs text-text-muted">{module.desc}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
