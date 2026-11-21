package domain

import (
	"context"
	"encoding/json"
	"time"
)

// DashboardOverview is the read model used by the operational dashboard.
// It deliberately contains presentation-ready joins to prevent client-side N+1 requests.
type DashboardOverview struct {
	Summary        DashboardSummary       `json:"summary"`
	MapLands       []DashboardMapLand     `json:"map_lahan"`
	ActiveBatches  []DashboardBatch       `json:"batch_aktif"`
	FarmAlerts     []DashboardFarmAlert   `json:"peringatan_kebun"`
	RecentHarvests []DashboardHarvest     `json:"panen_terbaru"`
}

type DashboardSummary struct {
	FarmerCount       int     `json:"total_petani"`
	LandAreaM2        float64 `json:"total_luas_m2"`
	CurrentMonthHarvestKG float64 `json:"panen_bulan_ini_kg"`
	ActiveBatchCount  int     `json:"total_batch_aktif"`
}

type DashboardMapLand struct {
	ID          string          `json:"id_lahan"`
	PlotName    string          `json:"nama_petak"`
	FarmerID    string          `json:"id_petani"`
	FarmerName  string          `json:"nama_petani"`
	Hamlet      string          `json:"dusun"`
	ElevationM  *int            `json:"elevasi_mdpl,omitempty"`
	AreaM2      *float64        `json:"luas_m2,omitempty"`
	TreeCount   int             `json:"total_pohon"`
	Polygon     json.RawMessage `json:"polygon_geom,omitempty"`

	// Ringkasan agronomi per lahan untuk lapisan warna di peta dashboard.
	// ActivePests hanya memuat serangan yang belum TERKENDALI, maksimal MapLandPestLimit
	// (terparah dulu); jumlah sebenarnya ada di ActivePestCount.
	ActivePests        []DashboardLandPest         `json:"hama_aktif"`
	ActivePestCount    int                         `json:"jumlah_hama_aktif"`
	PestHistoryCount   int                         `json:"jumlah_riwayat_hama"`
	LastFertilization  *DashboardLandFertilization `json:"pemupukan_terakhir"`
	FertilizationCount int                         `json:"jumlah_pemupukan"`
	LastSoil           *DashboardLandSoil          `json:"tanah_terakhir"`
	Varieties          []DashboardLandVariety      `json:"varietas"`
}

// MapLandPestLimit membatasi jumlah serangan aktif yang dirinci per lahan pada payload peta.
const MapLandPestLimit = 3

// DashboardLandPest adalah satu serangan hama/penyakit yang belum terkendali.
type DashboardLandPest struct {
	IncidentID  string           `json:"id_insiden"`
	PestDisease string           `json:"jenis_hama_penyakit"`
	Severity    TingkatSerangan  `json:"tingkat_serangan"`
	Status      StatusPenanganan `json:"status_penanganan"`
	FoundAt     time.Time        `json:"tanggal_ditemukan"`
	Action      *string          `json:"tindakan_penanganan,omitempty"`
}

// DashboardLandFertilization adalah pemupukan terakhir pada sebuah lahan.
type DashboardLandFertilization struct {
	AppliedAt  time.Time `json:"tanggal_aplikasi"`
	Fertilizer string    `json:"jenis_pupuk"`
	DoseKG     float64   `json:"dosis_kg"`
}

// DashboardLandSoil adalah pengukuran kondisi tanah terakhir pada sebuah lahan.
type DashboardLandSoil struct {
	MeasuredAt   time.Time `json:"tanggal_ukur"`
	PH           *float64  `json:"ph_tanah"`
	Moisture     *float64  `json:"kelembapan"`
	TemperatureC *float64  `json:"suhu_celsius"`
	Nitrogen     *int      `json:"n_value"`
	Phosphorus   *int      `json:"p_value"`
	Potassium    *int      `json:"k_value"`
	EC           *int      `json:"ec_value"`
}

// DashboardLandVariety adalah jumlah pohon per varietas pada sebuah lahan.
type DashboardLandVariety struct {
	Variety   string `json:"varietas"`
	TreeCount int    `json:"jumlah_pohon"`
}

type DashboardBatch struct {
	ID                  string           `json:"id_batch"`
	QRTraceCode         string           `json:"kode_qr_trace"`
	MethodCode          string           `json:"metode_proses"`
	CherryInputKG       float64          `json:"total_input_ceri_kg"`
	Status              ProcessingStatus `json:"status_proses"`
	EstimatedCompletion *time.Time       `json:"estimasi_tanggal_selesai,omitempty"`
}

type DashboardFarmAlert struct {
	IncidentID    string           `json:"id_insiden"`
	LandID        string           `json:"id_lahan"`
	PlotName      string           `json:"nama_petak"`
	PestDisease   string           `json:"jenis_hama_penyakit"`
	Severity      TingkatSerangan  `json:"tingkat_serangan"`
	CurrentStatus StatusPenanganan `json:"status_penanganan"`
	FoundAt       time.Time        `json:"tanggal_ditemukan"`
}

type DashboardHarvest struct {
	ID             string           `json:"id_panen"`
	HarvestDate    time.Time        `json:"tanggal_panen"`
	FarmerName     string           `json:"nama_petani"`
	PlotName       string           `json:"nama_petak"`
	Variety        CoffeeVariety    `json:"varietas"`
	CherryWeightKG float64          `json:"berat_ceri_kg"`
	Allocation     AllocationStatus `json:"status_alokasi"`
}

type DashboardRepository interface {
	GetOverview(context.Context) (*DashboardOverview, error)
}
