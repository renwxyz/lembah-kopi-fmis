package domain

import (
	"context"
	"time"
)

// Kategori titik patokan di peta.
const (
	LandmarkMain       = "UTAMA" // lokasi Lembah Kopi sendiri
	LandmarkVillage    = "DESA"
	LandmarkWorship    = "IBADAH"
	LandmarkEducation  = "PENDIDIKAN"
	LandmarkGovernment = "PEMERINTAHAN"
	LandmarkHealth     = "KESEHATAN"
	LandmarkRoad       = "JALAN" // jalan, jembatan, pertigaan
	LandmarkOther      = "LAINNYA"
)

// Batas kasar wilayah Indonesia, untuk menangkap koordinat yang tertukar atau salah ketik.
const (
	LandmarkMinLatitude  = -11.5
	LandmarkMaxLatitude  = 6.5
	LandmarkMinLongitude = 94.0
	LandmarkMaxLongitude = 142.0
)

// Landmark adalah satu pin patokan bernama di peta.
type Landmark struct {
	ID          string    `json:"id_patokan"`
	Name        string    `json:"nama"`
	Category    string    `json:"kategori"`
	Latitude    float64   `json:"latitude"`
	Longitude   float64   `json:"longitude"`
	Description string    `json:"keterangan"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// LandmarkRepository menyimpan titik patokan.
type LandmarkRepository interface {
	List(ctx context.Context) ([]Landmark, error)
	Get(ctx context.Context, id string) (*Landmark, error)
	Create(ctx context.Context, landmark *Landmark) error
	Update(ctx context.Context, landmark *Landmark) error
	Delete(ctx context.Context, id string) error
}
