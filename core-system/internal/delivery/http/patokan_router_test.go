package http

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"lembah-kopi/core-system/internal/delivery/http/handler"
	"lembah-kopi/core-system/internal/domain"
)

type fakeLandmarks struct{ handler.LandmarkUseCases }

func (fakeLandmarks) List(context.Context) ([]domain.Landmark, error) {
	return []domain.Landmark{}, nil
}

func (fakeLandmarks) Create(_ context.Context, l *domain.Landmark) (*domain.Landmark, error) {
	l.ID = "PTK-1"
	return l, nil
}

func (fakeLandmarks) Update(_ context.Context, l *domain.Landmark) (*domain.Landmark, error) {
	return l, nil
}

func (fakeLandmarks) Delete(context.Context, string) error { return nil }

func landmarkTestRouter() http.Handler {
	return NewRouter(
		(*handler.AuthHandler)(nil),
		nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil,
		"test-secret", nil,
		WithLandmarks(handler.NewLandmarkHandler(fakeLandmarks{})),
	)
}

func TestLandmarkRouteAccessControl(t *testing.T) {
	const body = `{"nama":"Masjid","kategori":"IBADAH","latitude":-7.35,"longitude":109.1}`
	tests := []struct {
		name, method, path, auth, body string
		want                           int
	}{
		{"harus login", http.MethodGet, "/api/v1/patokan", "", "", http.StatusUnauthorized},
		{"peran tak dikenal ditolak", http.MethodGet, "/api/v1/patokan", bearer(t, "GUEST"), "", http.StatusForbidden},
		{"admin boleh membaca", http.MethodGet, "/api/v1/patokan", bearer(t, domain.RoleAdminKelompokTani), "", http.StatusOK},
		{"admin boleh menambah", http.MethodPost, "/api/v1/patokan", bearer(t, domain.RoleAdminKelompokTani), body, http.StatusCreated},
		{"admin boleh mengubah", http.MethodPut, "/api/v1/patokan/PTK-1", bearer(t, domain.RoleAdminKelompokTani), body, http.StatusOK},
		{"admin boleh menghapus", http.MethodDelete, "/api/v1/patokan/PTK-1", bearer(t, domain.RoleAdminKelompokTani), "", http.StatusNoContent},
		{"peran tak dikenal tidak boleh menghapus", http.MethodDelete, "/api/v1/patokan/PTK-1", bearer(t, "GUEST"), "", http.StatusForbidden},
		{"menghapus tanpa login ditolak", http.MethodDelete, "/api/v1/patokan/PTK-1", "", "", http.StatusUnauthorized},
		{"super admin boleh menghapus", http.MethodDelete, "/api/v1/patokan/PTK-1", bearer(t, domain.RoleSuperAdmin), "", http.StatusNoContent},
	}
	router := landmarkTestRouter()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(tt.method, tt.path, strings.NewReader(tt.body))
			if tt.body != "" {
				request.Header.Set("Content-Type", "application/json")
			}
			if tt.auth != "" {
				request.Header.Set("Authorization", tt.auth)
			}
			response := httptest.NewRecorder()
			router.ServeHTTP(response, request)
			if response.Code != tt.want {
				t.Fatalf("status = %d, want %d (body: %s)", response.Code, tt.want, response.Body.String())
			}
		})
	}
}
