package http

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"lembah-kopi/core-system/internal/delivery/http/handler"
	"lembah-kopi/core-system/internal/domain"

	"github.com/golang-jwt/jwt/v5"
)

// fakeCMS menanam interface agar method yang tidak diuji akan panic bila terpanggil.
type fakeCMS struct{ handler.CMSUseCases }

func (fakeCMS) PublicHome(context.Context) (*domain.PublicHome, error) {
	return &domain.PublicHome{}, nil
}

func (fakeCMS) GetSettings(context.Context) (*domain.SiteSettings, error) {
	return &domain.SiteSettings{AboutValues: []domain.CommunityValue{}}, nil
}

func (fakeCMS) DeleteProduct(context.Context, string) error { return nil }

func (fakeCMS) ListPublicArticles(_ context.Context, page, pageSize int) (*domain.Page[domain.ArticleSummary], error) {
	return &domain.Page[domain.ArticleSummary]{Items: []domain.ArticleSummary{}, Page: page, PageSize: pageSize}, nil
}

// GetPublicArticle: slug "tidak-ada" meniru draf/slug tak dikenal.
func (fakeCMS) GetPublicArticle(_ context.Context, slug string) (*domain.Article, error) {
	if slug == "tidak-ada" {
		return nil, domain.ErrNotFound
	}
	return &domain.Article{ArticleSummary: domain.ArticleSummary{Slug: slug}, Blocks: []domain.ArticleBlock{}}, nil
}

func (fakeCMS) ListArticles(context.Context) ([]domain.ArticleSummary, error) {
	return []domain.ArticleSummary{}, nil
}

func (fakeCMS) DeleteArticle(context.Context, string) error { return nil }

func cmsTestRouter() http.Handler { return cmsTestRouterWith(fakeCMS{}) }

func cmsTestRouterWith(useCases handler.CMSUseCases) http.Handler {
	return NewRouter(
		(*handler.AuthHandler)(nil),
		nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil,
		"test-secret", nil,
		WithCMS(handler.NewCMSHandler(useCases)),
	)
}

// articleCapturingCMS merekam artikel yang diterima handler dari badan permintaan.
type articleCapturingCMS struct {
	fakeCMS
	got      *domain.Article
	pageArgs [2]int
}

func (c *articleCapturingCMS) ListPublicArticles(_ context.Context, page, pageSize int) (*domain.Page[domain.ArticleSummary], error) {
	c.pageArgs = [2]int{page, pageSize}
	return &domain.Page[domain.ArticleSummary]{Items: []domain.ArticleSummary{}, Page: page, PageSize: pageSize}, nil
}

func (c *articleCapturingCMS) CreateArticle(_ context.Context, a *domain.Article) (*domain.Article, error) {
	c.got = a
	a.ID = "ART-1"
	return a, nil
}

func (c *articleCapturingCMS) UpdateArticle(_ context.Context, a *domain.Article) (*domain.Article, error) {
	c.got = a
	return a, nil
}

func bearer(t *testing.T, role domain.AdminRole) string {
	t.Helper()
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": "ADM-1", "role": string(role), "exp": time.Now().Add(time.Hour).Unix(),
	}).SignedString([]byte("test-secret"))
	if err != nil {
		t.Fatal(err)
	}
	return "Bearer " + token
}

func TestCMSRouteAccessControl(t *testing.T) {
	tests := []struct {
		name, method, path, auth string
		want                     int
	}{
		{"public home needs no token", http.MethodGet, "/api/v1/public/home", "", http.StatusOK},
		{"cms needs token", http.MethodGet, "/api/v1/cms/pengaturan", "", http.StatusUnauthorized},
		{"admin can read cms", http.MethodGet, "/api/v1/cms/pengaturan", bearer(t, domain.RoleAdminKelompokTani), http.StatusOK},
		{"super admin can read cms", http.MethodGet, "/api/v1/cms/pengaturan", bearer(t, domain.RoleSuperAdmin), http.StatusOK},
		{"unknown role is rejected", http.MethodGet, "/api/v1/cms/pengaturan", bearer(t, "GUEST"), http.StatusForbidden},
		{"admin cannot delete", http.MethodDelete, "/api/v1/cms/produk/KPI-1", bearer(t, domain.RoleAdminKelompokTani), http.StatusForbidden},
		{"super admin can delete", http.MethodDelete, "/api/v1/cms/produk/KPI-1", bearer(t, domain.RoleSuperAdmin), http.StatusNoContent},
		{"public articles need no token", http.MethodGet, "/api/v1/public/artikel", "", http.StatusOK},
		{"public article by slug needs no token", http.MethodGet, "/api/v1/public/artikel/hasil-panen", "", http.StatusOK},
		{"cms articles need token", http.MethodGet, "/api/v1/cms/artikel", "", http.StatusUnauthorized},
		{"unknown role cannot list cms articles", http.MethodGet, "/api/v1/cms/artikel", bearer(t, "GUEST"), http.StatusForbidden},
		{"admin can list cms articles", http.MethodGet, "/api/v1/cms/artikel", bearer(t, domain.RoleAdminKelompokTani), http.StatusOK},
		{"super admin can list cms articles", http.MethodGet, "/api/v1/cms/artikel", bearer(t, domain.RoleSuperAdmin), http.StatusOK},
		{"admin cannot delete article", http.MethodDelete, "/api/v1/cms/artikel/ART-1", bearer(t, domain.RoleAdminKelompokTani), http.StatusForbidden},
		{"super admin can delete article", http.MethodDelete, "/api/v1/cms/artikel/ART-1", bearer(t, domain.RoleSuperAdmin), http.StatusNoContent},
	}
	router := cmsTestRouter()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(tt.method, tt.path, nil)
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

func TestPublicHomeIsCacheable(t *testing.T) {
	response := httptest.NewRecorder()
	cmsTestRouter().ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/public/home", nil))
	if got := response.Header().Get("Cache-Control"); got == "" {
		t.Fatal("expected Cache-Control header on public home")
	}
}


func TestPublicArticleNotFoundIs404(t *testing.T) {
	response := httptest.NewRecorder()
	cmsTestRouter().ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/public/artikel/tidak-ada", nil))
	if response.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404 (body: %s)", response.Code, response.Body.String())
	}
}

func TestPublicArticleEndpointsAreNotCached(t *testing.T) {
	for _, path := range []string{"/api/v1/public/artikel", "/api/v1/public/artikel/hasil-panen"} {
		response := httptest.NewRecorder()
		cmsTestRouter().ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		if got := response.Header().Get("Cache-Control"); got != "no-cache" {
			t.Fatalf("%s: Cache-Control = %q, want no-cache", path, got)
		}
	}
}

func articleRequest(method, path, body string, auth string) *http.Request {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Authorization", auth)
	return request
}

const articleBody = `{"judul":"Panen Raya","ringkasan":"Ringkas","header_foto_key":"artikel/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp",` +
	`"isi":[{"tipe":"paragraf","teks":"Halo"},{"tipe":"gambar","foto_key":"artikel/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.webp","keterangan":"Foto","foto_url":"http://x"}],` +
	`"status":"TERBIT","tanggal_terbit":"2026-11-21"}`

func TestCreateArticleMapsRequestBody(t *testing.T) {
	capture := &articleCapturingCMS{}
	response := httptest.NewRecorder()
	cmsTestRouterWith(capture).ServeHTTP(response,
		articleRequest(http.MethodPost, "/api/v1/cms/artikel", articleBody, bearer(t, domain.RoleAdminKelompokTani)))

	if response.Code != http.StatusCreated {
		t.Fatalf("status = %d, want 201 (body: %s)", response.Code, response.Body.String())
	}
	got := capture.got
	if got == nil {
		t.Fatal("handler tidak meneruskan artikel ke service")
	}
	if got.Title != "Panen Raya" || got.Summary != "Ringkas" || got.Status != "TERBIT" || got.PublishDate != "2026-11-21" {
		t.Fatalf("field artikel tidak terpetakan: %+v", got.ArticleSummary)
	}
	if got.HeaderImageKey != "artikel/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp" {
		t.Fatalf("header_foto_key tidak terpetakan: %q", got.HeaderImageKey)
	}
	if len(got.Blocks) != 2 || got.Blocks[0].Text != "Halo" || got.Blocks[1].ImageKey != "artikel/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.webp" {
		t.Fatalf("blok tidak terpetakan: %+v", got.Blocks)
	}
	if !strings.Contains(response.Body.String(), `"id_artikel":"ART-1"`) {
		t.Fatalf("respons harus memuat id_artikel: %s", response.Body.String())
	}
}

func TestUpdateArticleUsesIDFromPath(t *testing.T) {
	capture := &articleCapturingCMS{}
	response := httptest.NewRecorder()
	cmsTestRouterWith(capture).ServeHTTP(response,
		articleRequest(http.MethodPut, "/api/v1/cms/artikel/ART-9", articleBody, bearer(t, domain.RoleSuperAdmin)))

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body: %s)", response.Code, response.Body.String())
	}
	if capture.got == nil || capture.got.ID != "ART-9" {
		t.Fatalf("ID harus diambil dari alamat, dapat %+v", capture.got)
	}
}

func TestCreateArticleRejectsUnknownFields(t *testing.T) {
	capture := &articleCapturingCMS{}
	response := httptest.NewRecorder()
	body := `{"judul":"X","slug":"coba-ubah-slug"}`
	cmsTestRouterWith(capture).ServeHTTP(response,
		articleRequest(http.MethodPost, "/api/v1/cms/artikel", body, bearer(t, domain.RoleSuperAdmin)))

	if response.Code == http.StatusCreated || capture.got != nil {
		t.Fatalf("field tak dikenal (slug) tidak boleh diterima: status %d", response.Code)
	}
}

// Review akhir minor #7: isi yang melebihi batas 1 MiB harus mendapat pesan yang menjelaskan sebabnya,
// bukan "data tidak valid" polos.
func TestOversizedRequestBodyHasClearMessage(t *testing.T) {
	huge := `{"judul":"X","ringkasan":"` + strings.Repeat("a", (1<<20)+1024) + `"}`
	response := httptest.NewRecorder()
	cmsTestRouterWith(&articleCapturingCMS{}).ServeHTTP(response,
		articleRequest(http.MethodPost, "/api/v1/cms/artikel", huge, bearer(t, domain.RoleSuperAdmin)))

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400 (body: %.200s)", response.Code, response.Body.String())
	}
	if !strings.Contains(strings.ToLower(response.Body.String()), "terlalu besar") {
		t.Fatalf("pesan harus menyebut isi terlalu besar: %.300s", response.Body.String())
	}
}

func TestPublicArticlesPaginationQuery(t *testing.T) {
	tests := []struct {
		name, query string
		wantPage    [2]int
		wantStatus  int
	}{
		{"bawaan halaman 1 berisi 9", "", [2]int{1, 9}, http.StatusOK},
		{"halaman dan ukuran dari query", "?page=3&page_size=5", [2]int{3, 5}, http.StatusOK},
		{"page bukan angka ditolak", "?page=abc", [2]int{}, http.StatusBadRequest},
		{"page_size bukan angka ditolak", "?page_size=x", [2]int{}, http.StatusBadRequest},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			capture := &articleCapturingCMS{}
			response := httptest.NewRecorder()
			cmsTestRouterWith(capture).ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/public/artikel"+tt.query, nil))
			if response.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d (body: %.200s)", response.Code, tt.wantStatus, response.Body.String())
			}
			if tt.wantStatus == http.StatusOK && capture.pageArgs != tt.wantPage {
				t.Fatalf("handler meneruskan %v, want %v", capture.pageArgs, tt.wantPage)
			}
		})
	}
}

// Review akhir minor #11: footer halaman artikel hanya butuh pengaturan situs, bukan seluruh /public/home.
func TestPublicSettingsEndpoint(t *testing.T) {
	response := httptest.NewRecorder()
	cmsTestRouter().ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/public/pengaturan", nil))
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 tanpa token (body: %.200s)", response.Code, response.Body.String())
	}
	if got := response.Header().Get("Cache-Control"); got != "no-cache" {
		t.Fatalf("Cache-Control = %q, want no-cache", got)
	}
	if !strings.Contains(response.Body.String(), `"about_nilai"`) {
		t.Fatalf("respons harus memuat pengaturan situs: %.200s", response.Body.String())
	}
}

// Pengaman endpoint publik terhadap pengulangan permintaan. Situs publik memanggil API dari SATU alamat IP
// (kontainernya), jadi batasnya sengaja longgar (30 permintaan/detik, burst 120) agar pengunjung
// sah tidak ikut terblokir, tetapi pengulangan tanpa henti dari satu alamat tetap ditolak.
func TestPublicEndpointsAreRateLimitedPerIP(t *testing.T) {
	router := cmsTestRouter()
	get := func(path, remote string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodGet, path, nil)
		request.RemoteAddr = remote
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		return response
	}

	allowed, limited := 0, 0
	var limitedResponse *httptest.ResponseRecorder
	for i := 0; i < 400; i++ {
		response := get("/api/v1/public/home", "192.0.2.50:4000")
		switch response.Code {
		case http.StatusOK:
			allowed++
		case http.StatusTooManyRequests:
			limited++
			limitedResponse = response
		default:
			t.Fatalf("status tak terduga %d", response.Code)
		}
	}
	if allowed < 100 || allowed > 160 {
		t.Fatalf("permintaan yang lolos = %d, want sekitar burst 120 (100..160)", allowed)
	}
	if limited == 0 || limitedResponse.Header().Get("Retry-After") == "" {
		t.Fatalf("pengulangan berlebihan harus ditolak 429 dengan Retry-After (ditolak %d)", limited)
	}

	// Batas dihitung per alamat: pengunjung lain tidak terpengaruh, dan semua rute publik berbagi satu batas per alamat.
	if code := get("/api/v1/public/home", "192.0.2.77:4000").Code; code != http.StatusOK {
		t.Fatalf("alamat lain tidak boleh ikut terblokir, status = %d", code)
	}
	for _, path := range []string{"/api/v1/public/artikel", "/api/v1/public/artikel/hasil-panen", "/api/v1/public/pengaturan"} {
		if code := get(path, "192.0.2.50:4000").Code; code != http.StatusTooManyRequests {
			t.Fatalf("%s dari alamat yang sudah dibatasi: status = %d, want 429", path, code)
		}
	}
}
