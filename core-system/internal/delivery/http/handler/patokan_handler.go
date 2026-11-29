package handler

import (
	"context"
	"net/http"

	"lembah-kopi/core-system/internal/domain"

	"github.com/go-chi/chi/v5"
)

type LandmarkUseCases interface {
	List(ctx context.Context) ([]domain.Landmark, error)
	Create(ctx context.Context, landmark *domain.Landmark) (*domain.Landmark, error)
	Update(ctx context.Context, landmark *domain.Landmark) (*domain.Landmark, error)
	Delete(ctx context.Context, id string) error
}

// LandmarkHandler melayani endpoint /patokan (titik patokan di peta dashboard).
type LandmarkHandler struct {
	useCases LandmarkUseCases
}

func NewLandmarkHandler(useCases LandmarkUseCases) *LandmarkHandler {
	return &LandmarkHandler{useCases: useCases}
}

type LandmarkRequest struct {
	Name        string  `json:"nama"`
	Category    string  `json:"kategori"`
	Latitude    float64 `json:"latitude"`
	Longitude   float64 `json:"longitude"`
	Description string  `json:"keterangan"`
}

func (h *LandmarkHandler) List(w http.ResponseWriter, r *http.Request) {
	items, err := h.useCases.List(r.Context())
	if err != nil {
		writeModuleError(w, r, err)
		return
	}
	writeSuccessResponse(w, http.StatusOK, "Daftar titik patokan berhasil diambil", items)
}

func (h *LandmarkHandler) Create(w http.ResponseWriter, r *http.Request) {
	var request LandmarkRequest
	if err := decodeRequest(w, r, &request); err != nil {
		writeModuleError(w, r, err)
		return
	}
	created, err := h.useCases.Create(r.Context(), request.toDomain(""))
	if err != nil {
		writeModuleError(w, r, err)
		return
	}
	writeSuccessResponse(w, http.StatusCreated, "Titik patokan berhasil ditambahkan", created)
}

func (h *LandmarkHandler) Update(w http.ResponseWriter, r *http.Request) {
	var request LandmarkRequest
	if err := decodeRequest(w, r, &request); err != nil {
		writeModuleError(w, r, err)
		return
	}
	updated, err := h.useCases.Update(r.Context(), request.toDomain(chi.URLParam(r, "id")))
	if err != nil {
		writeModuleError(w, r, err)
		return
	}
	writeSuccessResponse(w, http.StatusOK, "Titik patokan berhasil diperbarui", updated)
}

func (h *LandmarkHandler) Delete(w http.ResponseWriter, r *http.Request) {
	if err := h.useCases.Delete(r.Context(), chi.URLParam(r, "id")); err != nil {
		writeModuleError(w, r, err)
		return
	}
	writeNoContent(w)
}

func (request LandmarkRequest) toDomain(id string) *domain.Landmark {
	return &domain.Landmark{
		ID: id, Name: request.Name, Category: request.Category,
		Latitude: request.Latitude, Longitude: request.Longitude, Description: request.Description,
	}
}
