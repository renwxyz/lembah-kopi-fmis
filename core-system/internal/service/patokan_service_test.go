package service

import (
	"context"
	"errors"
	"math"
	"strings"
	"testing"

	"lembah-kopi/core-system/internal/domain"
)

type fakeLandmarkRepo struct {
	items map[string]domain.Landmark
}

func newFakeLandmarkRepo() *fakeLandmarkRepo {
	return &fakeLandmarkRepo{items: map[string]domain.Landmark{}}
}

func (f *fakeLandmarkRepo) List(context.Context) ([]domain.Landmark, error) {
	out := make([]domain.Landmark, 0, len(f.items))
	for _, item := range f.items {
		out = append(out, item)
	}
	return out, nil
}

func (f *fakeLandmarkRepo) Get(_ context.Context, id string) (*domain.Landmark, error) {
	item, ok := f.items[id]
	if !ok {
		return nil, domain.ErrNotFound
	}
	return &item, nil
}

func (f *fakeLandmarkRepo) Create(_ context.Context, landmark *domain.Landmark) error {
	f.items[landmark.ID] = *landmark
	return nil
}

func (f *fakeLandmarkRepo) Update(_ context.Context, landmark *domain.Landmark) error {
	if _, ok := f.items[landmark.ID]; !ok {
		return domain.ErrNotFound
	}
	f.items[landmark.ID] = *landmark
	return nil
}

func (f *fakeLandmarkRepo) Delete(_ context.Context, id string) error {
	if _, ok := f.items[id]; !ok {
		return domain.ErrNotFound
	}
	delete(f.items, id)
	return nil
}

func validLandmark() *domain.Landmark {
	return &domain.Landmark{Name: "Masjid Al-Ikhlas", Category: "IBADAH", Latitude: -7.3521, Longitude: 109.1023}
}

func TestLandmarkCreateNormalizesAndAssignsID(t *testing.T) {
	svc := NewLandmarkService(newFakeLandmarkRepo())
	input := validLandmark()
	input.Name = "  Masjid Al-Ikhlas  "
	input.Category = " ibadah "
	input.Description = "  Di pertigaan  "

	created, err := svc.Create(context.Background(), input)
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	if !strings.HasPrefix(created.ID, "PTK-") {
		t.Errorf("ID = %q, want prefix PTK-", created.ID)
	}
	if created.Name != "Masjid Al-Ikhlas" || created.Category != "IBADAH" || created.Description != "Di pertigaan" {
		t.Errorf("hasil tidak dinormalkan: %+v", created)
	}
}

func TestLandmarkEmptyCategoryDefaultsToOther(t *testing.T) {
	svc := NewLandmarkService(newFakeLandmarkRepo())
	input := validLandmark()
	input.Category = ""
	created, err := svc.Create(context.Background(), input)
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	if created.Category != domain.LandmarkOther {
		t.Errorf("Category = %q, want %q", created.Category, domain.LandmarkOther)
	}
}

func TestLandmarkValidation(t *testing.T) {
	tests := []struct {
		name   string
		mutate func(*domain.Landmark)
	}{
		{"nama kosong", func(l *domain.Landmark) { l.Name = "   " }},
		{"nama terlalu panjang", func(l *domain.Landmark) { l.Name = strings.Repeat("a", 101) }},
		{"keterangan terlalu panjang", func(l *domain.Landmark) { l.Description = strings.Repeat("b", 301) }},
		{"kategori tidak dikenal", func(l *domain.Landmark) { l.Category = "MAL" }},
		{"lintang dan bujur tertukar", func(l *domain.Landmark) { l.Latitude, l.Longitude = 109.1023, -7.3521 }},
		{"koordinat nol", func(l *domain.Landmark) { l.Latitude, l.Longitude = 0, 0 }},
		{"di luar Indonesia", func(l *domain.Landmark) { l.Latitude, l.Longitude = 48.85, 2.35 }},
		{"NaN", func(l *domain.Landmark) { l.Latitude = math.NaN() }},
		{"tak hingga", func(l *domain.Landmark) { l.Longitude = math.Inf(1) }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			input := validLandmark()
			tt.mutate(input)
			_, err := NewLandmarkService(newFakeLandmarkRepo()).Create(context.Background(), input)
			if !errors.Is(err, domain.ErrInvalid) {
				t.Fatalf("Create() error = %v, want ErrInvalid", err)
			}
		})
	}
}

func TestLandmarkNameAtLimitIsAccepted(t *testing.T) {
	input := validLandmark()
	input.Name = strings.Repeat("é", 100) // 100 karakter, bukan 100 byte
	if _, err := NewLandmarkService(newFakeLandmarkRepo()).Create(context.Background(), input); err != nil {
		t.Fatalf("nama 100 karakter harus diterima: %v", err)
	}
}

func TestLandmarkUpdateAndDelete(t *testing.T) {
	repo := newFakeLandmarkRepo()
	svc := NewLandmarkService(repo)
	created, err := svc.Create(context.Background(), validLandmark())
	if err != nil {
		t.Fatal(err)
	}

	moved := validLandmark()
	moved.ID, moved.Latitude, moved.Longitude = created.ID, -7.36, 109.11
	updated, err := svc.Update(context.Background(), moved)
	if err != nil {
		t.Fatalf("Update() error = %v", err)
	}
	if updated.Latitude != -7.36 || updated.Longitude != 109.11 {
		t.Errorf("koordinat tidak berpindah: %+v", updated)
	}

	missing := validLandmark()
	missing.ID = "PTK-TIDAK-ADA"
	if _, err := svc.Update(context.Background(), missing); !errors.Is(err, domain.ErrNotFound) {
		t.Errorf("Update() id tidak ada: error = %v, want ErrNotFound", err)
	}

	if err := svc.Delete(context.Background(), created.ID); err != nil {
		t.Fatalf("Delete() error = %v", err)
	}
	if err := svc.Delete(context.Background(), created.ID); !errors.Is(err, domain.ErrNotFound) {
		t.Errorf("Delete() kedua kali: error = %v, want ErrNotFound", err)
	}
}

// Penghapusan pin kini boleh dilakukan admin (bukan hanya super admin), jadi pin utama
// (lokasi Lembah Kopi sendiri) dilindungi agar tidak terhapus tanpa sengaja.
func TestDeleteLandmarkProtectsMainPin(t *testing.T) {
	repo := newFakeLandmarkRepo()
	repo.items["PTK-UTAMA"] = domain.Landmark{ID: "PTK-UTAMA", Name: "Lembah Kopi", Category: domain.LandmarkMain}
	repo.items["PTK-MASJID"] = domain.Landmark{ID: "PTK-MASJID", Name: "Masjid", Category: domain.LandmarkWorship}
	svc := NewLandmarkService(repo)
	ctx := context.Background()

	err := svc.Delete(ctx, "PTK-UTAMA")
	if !errors.Is(err, domain.ErrInvalid) {
		t.Fatalf("menghapus pin utama harus ErrInvalid, galat = %v", err)
	}
	if !strings.Contains(strings.ToLower(err.Error()), "pin utama") {
		t.Fatalf("pesan harus menjelaskan pin utama tidak bisa dihapus: %q", err.Error())
	}
	if _, ok := repo.items["PTK-UTAMA"]; !ok {
		t.Fatal("pin utama tidak boleh terhapus")
	}

	if err := svc.Delete(ctx, "PTK-MASJID"); err != nil {
		t.Fatalf("pin biasa harus bisa dihapus: %v", err)
	}
	if _, ok := repo.items["PTK-MASJID"]; ok {
		t.Fatal("pin biasa harus terhapus")
	}

	if err := svc.Delete(ctx, "PTK-TIDAK-ADA"); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("pin tak dikenal harus ErrNotFound, galat = %v", err)
	}
}
