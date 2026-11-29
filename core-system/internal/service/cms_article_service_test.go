package service

import (
	"context"
	"errors"
	"io"
	"sort"
	"strings"
	"sync"
	"testing"

	"lembah-kopi/core-system/internal/domain"
)

type articleListCall struct {
	onlyPublished bool
	limit         int
}

// fakeArticleRepo menanam interface agar method yang tidak diuji akan panic bila terpanggil.
// Meniru perilaku repository asli: slug unik (ErrConflict), UpdateArticle tidak mengubah slug,
// dan blok kosong dikembalikan sebagai nil (kasus terburuk bagi service).
type fakeArticleRepo struct {
	domain.CMSRepository
	articles   map[string]*domain.Article
	takenSlugs map[string]bool
	listCalls  []articleListCall
	listErr    error // bila diisi, ListArticles gagal (meniru tabel belum ada)
	pageCalls  []articlePageCall
	referenced []string // untuk ReferencedImageKeys
	refErr     error
}

type articlePageCall struct{ limit, offset int }

func newFakeArticleRepo() *fakeArticleRepo {
	return &fakeArticleRepo{articles: map[string]*domain.Article{}, takenSlugs: map[string]bool{}}
}

func cloneArticle(a *domain.Article) *domain.Article {
	c := *a
	c.Blocks = append([]domain.ArticleBlock(nil), a.Blocks...)
	return &c
}

func (r *fakeArticleRepo) slugTaken(slug string) bool { return r.slugTakenExcept(slug, "") }

func (r *fakeArticleRepo) slugTakenExcept(slug, exceptID string) bool {
	if r.takenSlugs[slug] {
		return true
	}
	for id, a := range r.articles {
		if a.Slug == slug && id != exceptID {
			return true
		}
	}
	return false
}

func (r *fakeArticleRepo) CreateArticle(_ context.Context, a *domain.Article) error {
	if r.slugTaken(a.Slug) {
		return domain.ErrConflict
	}
	r.articles[a.ID] = cloneArticle(a)
	return nil
}

func (r *fakeArticleRepo) GetArticle(_ context.Context, id string) (*domain.Article, error) {
	a, ok := r.articles[id]
	if !ok {
		return nil, domain.ErrNotFound
	}
	return cloneArticle(a), nil
}

func (r *fakeArticleRepo) GetPublishedArticleBySlug(_ context.Context, slug string) (*domain.Article, error) {
	for _, a := range r.articles {
		if a.Slug == slug && a.Status == domain.ArticlePublished {
			return cloneArticle(a), nil
		}
	}
	return nil, domain.ErrNotFound
}

func (r *fakeArticleRepo) UpdateArticle(_ context.Context, a *domain.Article) error {
	if _, ok := r.articles[a.ID]; !ok {
		return domain.ErrNotFound
	}
	if r.slugTakenExcept(a.Slug, a.ID) {
		return domain.ErrConflict
	}
	r.articles[a.ID] = cloneArticle(a)
	return nil
}

func (r *fakeArticleRepo) DeleteArticle(_ context.Context, id string) error {
	if _, ok := r.articles[id]; !ok {
		return domain.ErrNotFound
	}
	delete(r.articles, id)
	return nil
}

func (r *fakeArticleRepo) ListArticles(_ context.Context, onlyPublished bool, limit int) ([]domain.ArticleSummary, error) {
	r.listCalls = append(r.listCalls, articleListCall{onlyPublished, limit})
	if r.listErr != nil {
		return nil, r.listErr
	}
	return []domain.ArticleSummary{{ID: "ART-1", HeaderImageKey: articleKey("a")}}, nil
}

func (r *fakeArticleRepo) ListPublishedArticlesPage(_ context.Context, limit, offset int) ([]domain.ArticleSummary, int, error) {
	r.pageCalls = append(r.pageCalls, articlePageCall{limit, offset})
	if r.listErr != nil {
		return nil, 0, r.listErr
	}
	return []domain.ArticleSummary{{ID: "ART-1", HeaderImageKey: articleKey("a")}}, 25, nil
}

// ArticleImageKeysInUseByOthers meniru query repository: kunci yang dirujuk artikel LAIN.
func (r *fakeArticleRepo) ArticleImageKeysInUseByOthers(_ context.Context, excludeID string, keys []string) ([]string, error) {
	wanted := map[string]bool{}
	for _, k := range keys {
		wanted[k] = true
	}
	var used []string
	for id, a := range r.articles {
		if id == excludeID {
			continue
		}
		for k := range articleImageKeys(a) {
			if wanted[k] {
				used = append(used, k)
			}
		}
	}
	return used, nil
}

func (r *fakeArticleRepo) ReferencedImageKeys(context.Context) ([]string, error) {
	if r.refErr != nil {
		return nil, r.refErr
	}
	return r.referenced, nil
}

// Bagian beranda lain: cukup mengembalikan data kosong.
func (r *fakeArticleRepo) GetSettings(context.Context) (*domain.SiteSettings, error) {
	return &domain.SiteSettings{}, nil
}
func (r *fakeArticleRepo) ListProducts(context.Context) ([]domain.CoffeeProduct, error) {
	return nil, nil
}
func (r *fakeArticleRepo) ListMedia(context.Context, bool) ([]domain.MediaEmbed, error) {
	return nil, nil
}
func (r *fakeArticleRepo) ListAgenda(context.Context, int) ([]domain.Agenda, error) {
	return nil, nil
}
func (r *fakeArticleRepo) ListGallery(context.Context, int) ([]domain.GalleryPhoto, error) {
	return nil, nil
}

type fakeStorage struct {
	mu      sync.Mutex
	puts    []string
	deleted []string
	objects []domain.StoredObject // isi "bucket" untuk List
	listErr error
}

func (s *fakeStorage) Put(_ context.Context, key, _ string, _ []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.puts = append(s.puts, key)
	return nil
}
func (s *fakeStorage) Delete(_ context.Context, key string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.deleted = append(s.deleted, key)
	return nil
}
func (s *fakeStorage) List(_ context.Context, prefix string) ([]domain.StoredObject, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.listErr != nil {
		return nil, s.listErr
	}
	var out []domain.StoredObject
	for _, object := range s.objects {
		if strings.HasPrefix(object.Key, prefix) {
			out = append(out, object)
		}
	}
	return out, nil
}
func (s *fakeStorage) deletedCount() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.deleted)
}
func (s *fakeStorage) PublicURL(key string) string { return "http://minio/lembah-kopi/" + key }

func (s *fakeStorage) deletedSorted() []string {
	out := append([]string(nil), s.deleted...)
	sort.Strings(out)
	return out
}

type fakeImages struct{}

func (fakeImages) ToWebP(_ context.Context, _ io.Reader) ([]byte, error) { return []byte("webp"), nil }

func newArticleService() (*CMSService, *fakeArticleRepo, *fakeStorage) {
	repo, storage := newFakeArticleRepo(), &fakeStorage{}
	return NewCMSService(repo, storage, fakeImages{}), repo, storage
}

func imageBlock(key string) domain.ArticleBlock {
	return domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: key, Caption: "Foto"}
}

func paragraphBlock() domain.ArticleBlock {
	return domain.ArticleBlock{Type: domain.ArticleBlockParagraph, Text: "Isi paragraf."}
}

func TestCreateArticleRetriesSlugConflict(t *testing.T) {
	svc, repo, _ := newArticleService()
	repo.takenSlugs["judul-saya"] = true
	article := publishedArticle()
	article.Title = "Judul Saya"

	created, err := svc.CreateArticle(context.Background(), article)
	if err != nil {
		t.Fatal(err)
	}
	if created.Slug != "judul-saya-2" {
		t.Fatalf("slug = %q, want judul-saya-2", created.Slug)
	}
	if !strings.HasPrefix(created.ID, "ART-") {
		t.Fatalf("ID = %q harus berawalan ART-", created.ID)
	}
}

func TestCreateArticleRejectsInvalidWithoutTouchingRepo(t *testing.T) {
	svc, repo, _ := newArticleService()
	article := publishedArticle()
	article.Summary = ""
	if _, err := svc.CreateArticle(context.Background(), article); !errors.Is(err, domain.ErrInvalid) {
		t.Fatalf("galat = %v, want ErrInvalid", err)
	}
	if len(repo.articles) != 0 {
		t.Fatal("artikel tidak valid tidak boleh disimpan")
	}
}

func TestUpdateArticleKeepsSlugAndRemovesDroppedImages(t *testing.T) {
	svc, _, storage := newArticleService()
	ctx := context.Background()
	original := publishedArticle() // header = a
	original.Title = "Judul Awal"
	original.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b")), imageBlock(articleKey("c"))}
	created, err := svc.CreateArticle(ctx, original)
	if err != nil {
		t.Fatal(err)
	}
	storage.deleted = nil

	changed := publishedArticle()
	changed.ID = created.ID
	changed.Title = "Judul Diubah"
	changed.HeaderImageKey = articleKey("d")
	changed.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))}
	updated, err := svc.UpdateArticle(ctx, changed)
	if err != nil {
		t.Fatal(err)
	}

	if updated.Slug != "judul-awal" {
		t.Fatalf("slug harus tetap judul-awal, dapat %q", updated.Slug)
	}
	if updated.Title != "Judul Diubah" {
		t.Fatalf("judul harus berubah, dapat %q", updated.Title)
	}
	want := []string{articleKey("a"), articleKey("c")}
	if got := storage.deletedSorted(); strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("file terhapus = %v, want %v", got, want)
	}
}

func TestUpdateArticleKeepsStillReferencedImage(t *testing.T) {
	svc, _, storage := newArticleService()
	ctx := context.Background()
	original := publishedArticle()
	original.HeaderImageKey = articleKey("b")
	original.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))} // foto sama di header dan blok
	created, err := svc.CreateArticle(ctx, original)
	if err != nil {
		t.Fatal(err)
	}
	storage.deleted = nil

	changed := publishedArticle()
	changed.ID = created.ID
	changed.HeaderImageKey = articleKey("b")
	changed.Blocks = []domain.ArticleBlock{paragraphBlock()} // blok gambar dibuang, header tetap b
	if _, err := svc.UpdateArticle(ctx, changed); err != nil {
		t.Fatal(err)
	}
	if len(storage.deleted) != 0 {
		t.Fatalf("foto yang masih dirujuk header tidak boleh dihapus, terhapus: %v", storage.deleted)
	}
}

func TestDeleteArticleRemovesAllImages(t *testing.T) {
	svc, _, storage := newArticleService()
	ctx := context.Background()
	original := publishedArticle() // header = a
	original.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b")), imageBlock(articleKey("c"))}
	created, err := svc.CreateArticle(ctx, original)
	if err != nil {
		t.Fatal(err)
	}

	if err := svc.DeleteArticle(ctx, created.ID); err != nil {
		t.Fatal(err)
	}
	want := []string{articleKey("a"), articleKey("b"), articleKey("c")}
	if got := storage.deletedSorted(); strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("file terhapus = %v, want %v (masing-masing sekali)", got, want)
	}
	if _, err := svc.GetArticle(ctx, created.ID); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("artikel harus hilang, galat = %v", err)
	}
}

func TestPublicQueriesAskForPublishedOnly(t *testing.T) {
	svc, repo, _ := newArticleService()
	ctx := context.Background()

	home, err := svc.PublicHome(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.ListArticles(ctx); err != nil {
		t.Fatal(err)
	}

	want := []articleListCall{{true, 3}, {false, 0}}
	if len(repo.listCalls) < len(want) {
		t.Fatalf("panggilan ListArticles = %v, want %v", repo.listCalls, want)
	}
	for i, w := range want {
		if got := repo.listCalls[i]; got != w {
			t.Fatalf("panggilan ke-%d = %+v, want %+v", i+1, got, w)
		}
	}
	if home.Articles == nil || len(home.Articles) != 1 {
		t.Fatalf("PublicHome harus memuat artikel, dapat %v", home.Articles)
	}
	if home.Articles[0].HeaderImageURL != "http://minio/lembah-kopi/"+articleKey("a") {
		t.Fatalf("URL header kartu harus terisi, dapat %q", home.Articles[0].HeaderImageURL)
	}
}

func TestPublicArticleHidesDraft(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()
	draft := &domain.Article{ArticleSummary: domain.ArticleSummary{Title: "Catatan Awal"}}
	created, err := svc.CreateArticle(ctx, draft)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.GetPublicArticle(ctx, created.Slug); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("draf lewat slug harus ErrNotFound, galat = %v", err)
	}

	publish := publishedArticle()
	publish.ID = created.ID
	published, err := svc.UpdateArticle(ctx, publish)
	if err != nil {
		t.Fatal(err)
	}
	// Alamat mengikuti judul final saat pertama terbit (lalu terkunci).
	if _, err := svc.GetPublicArticle(ctx, published.Slug); err != nil {
		t.Fatalf("setelah Terbit harus bisa dibaca lewat alamat barunya: %v", err)
	}

	back := publishedArticle()
	back.ID = created.ID
	back.Status = domain.ArticleDraft
	if _, err := svc.UpdateArticle(ctx, back); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.GetPublicArticle(ctx, published.Slug); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("Terbit yang dikembalikan ke Draf harus hilang, galat = %v", err)
	}
}

func TestArticleResponsesNeverHaveNilBlocks(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()

	draft, err := svc.CreateArticle(ctx, &domain.Article{ArticleSummary: domain.ArticleSummary{Title: "Draf kosong"}})
	if err != nil {
		t.Fatal(err)
	}
	if draft.Blocks == nil {
		t.Fatal("hasil CreateArticle: Blocks tidak boleh nil")
	}
	got, err := svc.GetArticle(ctx, draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Blocks == nil || len(got.Blocks) != 0 {
		t.Fatalf("GetArticle artikel tanpa blok: Blocks = %#v, want slice kosong non-nil", got.Blocks)
	}

	withImage := publishedArticle()
	withImage.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))}
	created, err := svc.CreateArticle(ctx, withImage)
	if err != nil {
		t.Fatal(err)
	}
	public, err := svc.GetPublicArticle(ctx, created.Slug)
	if err != nil {
		t.Fatal(err)
	}
	if public.HeaderImageURL != "http://minio/lembah-kopi/"+articleKey("a") {
		t.Fatalf("HeaderImageURL = %q", public.HeaderImageURL)
	}
	if public.Blocks[1].ImageURL != "http://minio/lembah-kopi/"+articleKey("b") {
		t.Fatalf("ImageURL blok gambar = %q", public.Blocks[1].ImageURL)
	}
}

func TestUploadImageAcceptsArticleFolder(t *testing.T) {
	svc, _, storage := newArticleService()
	uploaded, err := svc.UploadImage(context.Background(), "artikel", strings.NewReader("x"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(uploaded.Key, "artikel/") || !strings.HasSuffix(uploaded.Key, ".webp") {
		t.Fatalf("kunci = %q, want artikel/<hex>.webp", uploaded.Key)
	}
	if len(storage.puts) != 1 || storage.puts[0] != uploaded.Key {
		t.Fatalf("file harus tersimpan dengan kunci %q, puts = %v", uploaded.Key, storage.puts)
	}
}

// Review akhir #5: bila migrasi artikel terlambat diterapkan, query artikel gagal. Seluruh beranda
// (produk, media, agenda, galeri, pengaturan) tidak boleh ikut kosong; hanya bagian Artikel yang hilang.
func TestPublicHomeSurvivesArticleQueryFailure(t *testing.T) {
	svc, repo, _ := newArticleService()
	repo.listErr = errors.New(`relation "cms_artikel" does not exist`)

	home, err := svc.PublicHome(context.Background())
	if err != nil {
		t.Fatalf("beranda tidak boleh gagal total karena bagian Artikel: %v", err)
	}
	if home.Articles == nil || len(home.Articles) != 0 {
		t.Fatalf("Articles harus slice kosong non-nil, dapat %#v", home.Articles)
	}

	// Halaman daftar artikel sendiri tetap harus melaporkan galat (bukan daftar kosong palsu).
	if _, err := svc.ListPublicArticles(context.Background(), 1, 9); err == nil {
		t.Fatal("ListPublicArticles harus mengembalikan galat saat query gagal")
	}
}
