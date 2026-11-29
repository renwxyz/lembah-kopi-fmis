import type { ReactNode } from "react";
import { formatDate, formatHandlingStatus, formatNumber, formatSeverity } from "@/lib/format";
import { MAP_STATUS_COLORS } from "@/lib/map-colors";
import {
  daysSince,
  evaluateFertilization,
  evaluateLand,
  evaluatePest,
  evaluateSoil,
  soilPhCategory,
  type LandEvaluation,
  type MapLayerId,
  type SpreadRisk,
} from "@/features/dashboard/map-layers";
import type { DashboardMapLand } from "@/features/dashboard/types";

interface DashboardLandDetailsProps {
  land: DashboardMapLand;
  layer: MapLayerId;
  spreadRisk: SpreadRisk | null;
  now: Date;
}

const PH_LABEL = {
  asam: "terlalu asam",
  "agak-asam": "agak asam",
  ideal: "ideal",
  tinggi: "di atas ideal",
} as const;

function agoText(days: number | null): string {
  if (days === null) return "";
  if (days === 0) return "hari ini";
  if (days === 1) return "kemarin";
  return `${days} hari lalu`;
}

function titleCase(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : value;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-text-muted">{label}</span>
      <span className="text-right font-semibold">{children}</span>
    </div>
  );
}

function StatusDot({ evaluation }: { evaluation: LandEvaluation }) {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border-2 align-middle"
      style={{
        borderColor: evaluation.color,
        backgroundColor: `${evaluation.color}66`,
        borderStyle: evaluation.dashed ? "dashed" : "solid",
      }}
    />
  );
}

function StatusPill({ evaluation }: { evaluation: LandEvaluation }) {
  return (
    <div
      className="rounded-lg border px-2.5 py-1.5 text-xs font-bold"
      style={{ borderColor: evaluation.color, backgroundColor: `${evaluation.color}1F` }}
    >
      <StatusDot evaluation={evaluation} />
      {evaluation.label}
    </div>
  );
}

function pestSummary(land: DashboardMapLand, risk: SpreadRisk | null): string {
  const pests = land.hama_aktif ?? [];
  if (pests.length > 0) {
    const extra = (land.jumlah_hama_aktif ?? pests.length) - 1;
    return `${pests[0].jenis_hama_penyakit} (${formatSeverity(pests[0].tingkat_serangan)})${extra > 0 ? ` +${extra} lainnya` : ""}`;
  }
  if (risk) return `Berisiko tertular dari ${risk.sourceName}, ± ${Math.round(risk.distanceM)} m`;
  return "Tidak ada serangan aktif";
}

function fertilizationSummary(land: DashboardMapLand, now: Date): string {
  const last = land.pemupukan_terakhir;
  if (!last) return "Belum ada catatan";
  return `${formatDate(last.tanggal_aplikasi)} (${agoText(daysSince(last.tanggal_aplikasi, now))})`;
}

function soilSummary(land: DashboardMapLand): string {
  const soil = land.tanah_terakhir;
  const category = soilPhCategory(soil?.ph_tanah);
  if (!soil || soil.ph_tanah == null || !category) return "Belum diukur";
  return `pH ${formatNumber(soil.ph_tanah, 1)} (${PH_LABEL[category]})`;
}

function SummaryBody({ land, spreadRisk, now }: Omit<DashboardLandDetailsProps, "layer">) {
  const pestEval = evaluatePest(land, spreadRisk);
  const fertEval = evaluateFertilization(land, now);
  const soilEval = evaluateSoil(land);
  const varieties = (land.varietas ?? [])
    .map((v) => `${titleCase(v.varietas)} ${formatNumber(v.jumlah_pohon, 0)}`)
    .join(" · ");

  return (
    <>
      <div className="space-y-1.5">
        <Row label="Luas">
          {land.luas_m2 != null ? `${formatNumber(land.luas_m2 / 10000, 2)} Ha` : "—"}
        </Row>
        <Row label="Elevasi">
          {land.elevasi_mdpl != null ? `${formatNumber(land.elevasi_mdpl, 0)} mdpl` : "—"}
        </Row>
        <Row label="Populasi pohon">{formatNumber(land.total_pohon, 0)}</Row>
        {varieties && <p className="text-right text-[11px] text-text-muted">{varieties}</p>}
      </div>

      <div className="space-y-1.5 border-t border-border pt-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Kondisi terkini</p>
        <Row label="Hama">
          <StatusDot evaluation={pestEval} />
          {pestSummary(land, spreadRisk)}
        </Row>
        <Row label="Pemupukan">
          <StatusDot evaluation={fertEval} />
          {fertilizationSummary(land, now)}
        </Row>
        <Row label="Tanah">
          <StatusDot evaluation={soilEval} />
          {soilSummary(land)}
        </Row>
      </div>
    </>
  );
}

function PestBody({ land, spreadRisk }: Pick<DashboardLandDetailsProps, "land" | "spreadRisk">) {
  const pests = land.hama_aktif ?? [];
  const activeCount = land.jumlah_hama_aktif ?? pests.length;
  const more = activeCount - pests.length;

  return (
    <div className="space-y-2">
      {pests.length === 0 && (
        <p className="text-text-muted">Tidak ada serangan hama atau penyakit yang aktif di lahan ini.</p>
      )}

      {pests.map((pest) => (
        <div key={pest.id_insiden} className="space-y-0.5 rounded-lg bg-cream-50 p-2.5">
          <p className="font-bold">{pest.jenis_hama_penyakit}</p>
          <p className="text-text-muted">
            Tingkat {formatSeverity(pest.tingkat_serangan)} · {formatHandlingStatus(pest.status_penanganan)}
          </p>
          <p className="text-text-muted">Ditemukan {formatDate(pest.tanggal_ditemukan)}</p>
          {pest.tindakan_penanganan && <p className="italic text-text-muted">“{pest.tindakan_penanganan}”</p>}
        </div>
      ))}
      {more > 0 && <p className="text-text-muted">+ {more} serangan aktif lainnya</p>}

      {pests.length === 0 && spreadRisk && (
        <p
          className="rounded-lg border border-dashed p-2.5"
          style={{ borderColor: MAP_STATUS_COLORS.risk, backgroundColor: `${MAP_STATUS_COLORS.risk}1F` }}
        >
          Berisiko tertular <span className="font-semibold">{spreadRisk.pest}</span> dari{" "}
          <span className="font-semibold">{spreadRisk.sourceName}</span>: tepi lahan hanya ± {Math.round(spreadRisk.distanceM)} m.
          Perkiraan berdasarkan jarak saja.
        </p>
      )}

      <p className="border-t border-border pt-2 text-text-muted">
        Riwayat insiden tercatat: {formatNumber(land.jumlah_riwayat_hama ?? 0, 0)}
      </p>
    </div>
  );
}

function FertilizationBody({ land, now }: Pick<DashboardLandDetailsProps, "land" | "now">) {
  const last = land.pemupukan_terakhir;
  if (!last) return <p className="text-text-muted">Belum ada catatan pemupukan untuk lahan ini.</p>;

  return (
    <div className="space-y-1.5">
      <Row label="Terakhir dipupuk">{formatDate(last.tanggal_aplikasi)}</Row>
      <p className="text-right text-[11px] text-text-muted">{agoText(daysSince(last.tanggal_aplikasi, now))}</p>
      <Row label="Jenis pupuk">{last.jenis_pupuk}</Row>
      <Row label="Dosis">{formatNumber(last.dosis_kg, 2)} kg</Row>
      <Row label="Total tercatat">{formatNumber(land.jumlah_pemupukan ?? 0, 0)} kali</Row>
    </div>
  );
}

function SoilBody({ land, now }: Pick<DashboardLandDetailsProps, "land" | "now">) {
  const soil = land.tanah_terakhir;
  if (!soil) return <p className="text-text-muted">Belum ada pengukuran tanah untuk lahan ini.</p>;

  const category = soilPhCategory(soil.ph_tanah);
  const npk = [soil.n_value, soil.p_value, soil.k_value];

  return (
    <div className="space-y-1.5">
      <Row label="Diukur">{formatDate(soil.tanggal_ukur)}</Row>
      <p className="text-right text-[11px] text-text-muted">{agoText(daysSince(soil.tanggal_ukur, now))}</p>
      {soil.ph_tanah != null && (
        <Row label="pH tanah">
          {formatNumber(soil.ph_tanah, 1)}
          {category ? ` (${PH_LABEL[category]})` : ""}
        </Row>
      )}
      {soil.kelembapan != null && <Row label="Kelembapan">{formatNumber(soil.kelembapan, 1)} %</Row>}
      {soil.suhu_celsius != null && <Row label="Suhu">{formatNumber(soil.suhu_celsius, 1)} °C</Row>}
      {npk.some((value) => value != null) && (
        <Row label="N · P · K">{npk.map((value) => (value == null ? "—" : formatNumber(value, 0))).join(" · ")}</Row>
      )}
      {soil.ec_value != null && <Row label="EC">{formatNumber(soil.ec_value, 0)}</Row>}
    </div>
  );
}

/** Isi tooltip/popup sebuah lahan; menyesuaikan dengan lapisan highlight yang sedang aktif. */
export function DashboardLandDetails({ land, layer, spreadRisk, now }: DashboardLandDetailsProps) {
  const evaluation = evaluateLand(layer, land, { now, spreadRisk });

  return (
    <div className="w-[16.5rem] space-y-2.5 text-xs text-coffee-900">
      <div className="border-b border-border pb-2">
        <span className="inline-block rounded bg-primary-tint px-2 py-0.5 text-[10px] font-bold text-text-muted">
          {land.id_lahan}
        </span>
        <h3 className="mt-1 font-heading text-sm font-bold">{land.nama_petak}</h3>
        <p className="text-[11px] text-text-muted">
          {land.dusun} · {land.nama_petani}
        </p>
      </div>

      {layer !== "ringkasan" && <StatusPill evaluation={evaluation} />}

      {layer === "ringkasan" && <SummaryBody land={land} spreadRisk={spreadRisk} now={now} />}
      {layer === "hama" && <PestBody land={land} spreadRisk={spreadRisk} />}
      {layer === "pemupukan" && <FertilizationBody land={land} now={now} />}
      {layer === "tanah" && <SoilBody land={land} now={now} />}
    </div>
  );
}
