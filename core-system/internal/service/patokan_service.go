package service

import (
	"context"
	"fmt"
	"math"
	"strings"
	"unicode/utf8"

	"lembah-kopi/core-system/internal/domain"
)

var landmarkCategories = map[string]struct{}{
	domain.LandmarkMain: {}, domain.LandmarkVillage: {}, domain.LandmarkWorship: {},
	domain.LandmarkEducation: {}, domain.LandmarkGovernment: {}, domain.LandmarkHealth: {},
	domain.LandmarkRoad: {}, domain.LandmarkOther: {},
}

// LandmarkService mengelola titik patokan (pin bernama) di peta dashboard.
type LandmarkService struct {
	repository domain.LandmarkRepository
}

func NewLandmarkService(repository domain.LandmarkRepository) *LandmarkService {
	return &LandmarkService{repository: repository}
}

func (s *LandmarkService) List(ctx context.Context) ([]domain.Landmark, error) {
	return s.repository.List(ctx)
}

func (s *LandmarkService) Create(ctx context.Context, landmark *domain.Landmark) (*domain.Landmark, error) {
	if err := validateLandmark(landmark); err != nil {
		return nil, err
	}
	id, err := newIdentifier("PTK-")
	if err != nil {
		return nil, err
	}
	landmark.ID = id
	if err := s.repository.Create(ctx, landmark); err != nil {
		return nil, err
	}
	return landmark, nil
}

func (s *LandmarkService) Update(ctx context.Context, landmark *domain.Landmark) (*domain.Landmark, error) {
	if err := validateLandmark(landmark); err != nil {
		return nil, err
	}
	if err := s.repository.Update(ctx, landmark); err != nil {
		return nil, err
	}
	return s.repository.Get(ctx, landmark.ID)
}

// Delete menghapus pin. Pin utama (lokasi Lembah Kopi sendiri) tidak boleh dihapus: ubah atau
// pindahkan saja, supaya tidak hilang tanpa sengaja.
func (s *LandmarkService) Delete(ctx context.Context, id string) error {
	landmark, err := s.repository.Get(ctx, id)
	if err != nil {
		return err
	}
	if landmark.Category == domain.LandmarkMain {
		return fmt.Errorf("%w: pin utama tidak bisa dihapus, ubah atau pindahkan saja", domain.ErrInvalid)
	}
	return s.repository.Delete(ctx, id)
}

func validateLandmark(landmark *domain.Landmark) error {
	landmark.Name = strings.TrimSpace(landmark.Name)
	landmark.Description = strings.TrimSpace(landmark.Description)
	landmark.Category = strings.ToUpper(strings.TrimSpace(landmark.Category))
	if landmark.Category == "" {
		landmark.Category = domain.LandmarkOther
	}

	if err := requireText("nama patokan", landmark.Name, 100); err != nil {
		return err
	}
	if utf8.RuneCountInString(landmark.Description) > 300 {
		return fmt.Errorf("%w: keterangan maksimal 300 karakter", domain.ErrInvalid)
	}
	if _, ok := landmarkCategories[landmark.Category]; !ok {
		return fmt.Errorf("%w: kategori patokan tidak dikenal", domain.ErrInvalid)
	}
	if !finiteInRange(landmark.Latitude, domain.LandmarkMinLatitude, domain.LandmarkMaxLatitude) ||
		!finiteInRange(landmark.Longitude, domain.LandmarkMinLongitude, domain.LandmarkMaxLongitude) {
		return fmt.Errorf("%w: koordinat harus berada di wilayah Indonesia (periksa apakah lintang dan bujur tertukar)", domain.ErrInvalid)
	}
	return nil
}

func finiteInRange(value, min, max float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0) && value >= min && value <= max
}
