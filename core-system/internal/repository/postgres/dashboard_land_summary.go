package postgres

import (
	"context"

	"lembah-kopi/core-system/internal/domain"
)

// attachLandSummaries mengisi ringkasan agronomi tiap lahan (hama aktif, pemupukan terakhir,
// kondisi tanah terakhir, varietas) memakai satu query per topik untuk seluruh lahan,
// sehingga tidak ada N+1 query. lands tidak boleh diubah ukurannya selama fungsi ini berjalan.
func (r *dashboardRepository) attachLandSummaries(ctx context.Context, lands []domain.DashboardMapLand) error {
	if len(lands) == 0 {
		return nil
	}
	byID := make(map[string]*domain.DashboardMapLand, len(lands))
	for i := range lands {
		lands[i].ActivePests = make([]domain.DashboardLandPest, 0)
		lands[i].Varieties = make([]domain.DashboardLandVariety, 0)
		byID[lands[i].ID] = &lands[i]
	}

	// Hama aktif: status terbaru bukan TERKENDALI, sama seperti panel Peringatan Kebun.
	// Urutan: terparah dulu, lalu yang terbaru.
	pestRows, err := r.db.QueryContext(ctx, `
		SELECT i.id_lahan, i.id_insiden, i.jenis_hama_penyakit, i.tingkat_serangan,
			latest.status_penanganan, i.tanggal_ditemukan, latest.tindakan_penanganan
		FROM riwayat_hama_penyakit i
		JOIN LATERAL (
			SELECT status_penanganan, tindakan_penanganan
			FROM riwayat_penanganan_hama_penyakit
			WHERE id_insiden = i.id_insiden
			ORDER BY tanggal_penanganan DESC, id_riwayat_penanganan DESC
			LIMIT 1
		) latest ON TRUE
		WHERE latest.status_penanganan <> 'TERKENDALI'
		ORDER BY i.id_lahan,
			CASE i.tingkat_serangan WHEN 'BERAT' THEN 3 WHEN 'SEDANG' THEN 2 ELSE 1 END DESC,
			i.tanggal_ditemukan DESC, i.id_insiden DESC`)
	if err != nil {
		return translateDatabaseError(err)
	}
	defer pestRows.Close()
	for pestRows.Next() {
		var landID string
		var pest domain.DashboardLandPest
		if err := pestRows.Scan(
			&landID, &pest.IncidentID, &pest.PestDisease, &pest.Severity,
			&pest.Status, &pest.FoundAt, &pest.Action,
		); err != nil {
			return translateDatabaseError(err)
		}
		land, ok := byID[landID]
		if !ok {
			continue
		}
		land.ActivePestCount++
		if len(land.ActivePests) < domain.MapLandPestLimit {
			land.ActivePests = append(land.ActivePests, pest)
		}
	}
	if err := pestRows.Err(); err != nil {
		return translateDatabaseError(err)
	}

	historyRows, err := r.db.QueryContext(ctx, `
		SELECT id_lahan, COUNT(*) FROM riwayat_hama_penyakit GROUP BY id_lahan`)
	if err != nil {
		return translateDatabaseError(err)
	}
	defer historyRows.Close()
	for historyRows.Next() {
		var landID string
		var count int
		if err := historyRows.Scan(&landID, &count); err != nil {
			return translateDatabaseError(err)
		}
		if land, ok := byID[landID]; ok {
			land.PestHistoryCount = count
		}
	}
	if err := historyRows.Err(); err != nil {
		return translateDatabaseError(err)
	}

	// Pemupukan terakhir per lahan; jumlah total dihitung window function sebelum DISTINCT ON.
	fertRows, err := r.db.QueryContext(ctx, `
		SELECT DISTINCT ON (id_lahan) id_lahan, tanggal_aplikasi, jenis_pupuk, dosis_kg,
			COUNT(*) OVER (PARTITION BY id_lahan)
		FROM riwayat_pemupukan
		ORDER BY id_lahan, tanggal_aplikasi DESC, id_pemupukan DESC`)
	if err != nil {
		return translateDatabaseError(err)
	}
	defer fertRows.Close()
	for fertRows.Next() {
		var landID string
		var fert domain.DashboardLandFertilization
		var total int
		if err := fertRows.Scan(&landID, &fert.AppliedAt, &fert.Fertilizer, &fert.DoseKG, &total); err != nil {
			return translateDatabaseError(err)
		}
		if land, ok := byID[landID]; ok {
			land.LastFertilization = &fert
			land.FertilizationCount = total
		}
	}
	if err := fertRows.Err(); err != nil {
		return translateDatabaseError(err)
	}

	soilRows, err := r.db.QueryContext(ctx, `
		SELECT DISTINCT ON (id_lahan) id_lahan, tanggal_ukur, ph_tanah, kelembapan,
			suhu_celsius, n_value, p_value, k_value, ec_value
		FROM log_kondisi_tanah
		ORDER BY id_lahan, tanggal_ukur DESC, id_log_tanah DESC`)
	if err != nil {
		return translateDatabaseError(err)
	}
	defer soilRows.Close()
	for soilRows.Next() {
		var landID string
		var soil domain.DashboardLandSoil
		if err := soilRows.Scan(
			&landID, &soil.MeasuredAt, &soil.PH, &soil.Moisture, &soil.TemperatureC,
			&soil.Nitrogen, &soil.Phosphorus, &soil.Potassium, &soil.EC,
		); err != nil {
			return translateDatabaseError(err)
		}
		if land, ok := byID[landID]; ok {
			land.LastSoil = &soil
		}
	}
	if err := soilRows.Err(); err != nil {
		return translateDatabaseError(err)
	}

	varietyRows, err := r.db.QueryContext(ctx, `
		SELECT id_lahan, varietas::text, SUM(jumlah_pohon)::int
		FROM inventaris_tanaman
		GROUP BY id_lahan, varietas
		ORDER BY id_lahan, SUM(jumlah_pohon) DESC, varietas`)
	if err != nil {
		return translateDatabaseError(err)
	}
	defer varietyRows.Close()
	for varietyRows.Next() {
		var landID string
		var variety domain.DashboardLandVariety
		if err := varietyRows.Scan(&landID, &variety.Variety, &variety.TreeCount); err != nil {
			return translateDatabaseError(err)
		}
		if land, ok := byID[landID]; ok {
			land.Varieties = append(land.Varieties, variety)
		}
	}
	return translateDatabaseError(varietyRows.Err())
}
