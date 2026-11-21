package postgres

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"slices"
	"testing"
	"time"

	"lembah-kopi/core-system/internal/domain"

	_ "github.com/jackc/pgx/v5/stdlib"
)

// Tes SQL artikel pada database sungguhan (dilewati bila TEST_DATABASE_URL kosong). Semua baris uji
// memakai id berawalan ART-ITEST- dan dihapus kembali oleh tes ini.

type articleDBHarness struct {
	t    *testing.T
	db   *sql.DB
	repo domain.CMSRepository
	ids  []string
	tag  string
}

func newArticleDBHarness(t *testing.T) *articleDBHarness {
	t.Helper()
	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		t.Fatal(err)
	}
	raw := make([]byte, 6)
	if _, err := rand.Read(raw); err != nil {
		t.Fatal(err)
	}
	h := &articleDBHarness{t: t, db: db, repo: NewCMSRepository(db), tag: hex.EncodeToString(raw)}
	t.Cleanup(func() {
		for _, id := range h.ids {
			if _, err := db.ExecContext(context.Background(), `DELETE FROM cms_artikel WHERE id_artikel = $1`, id); err != nil {
				t.Errorf("cleanup %s: %v", id, err)
			}
		}
		db.Close()
	})
	return h
}

// key membuat kunci foto artikel acak yang valid (tidak bentrok dengan data asli).
func (h *articleDBHarness) key() string {
	raw := make([]byte, 16)
	if _, err := rand.Read(raw); err != nil {
		h.t.Fatal(err)
	}
	return "artikel/" + hex.EncodeToString(raw) + ".webp"
}

func (h *articleDBHarness) create(name, status string, daysFromToday int, locked bool, header string, blocks ...domain.ArticleBlock) *domain.Article {
	h.t.Helper()
	wib := time.FixedZone("WIB", 7*3600)
	article := &domain.Article{
		ArticleSummary: domain.ArticleSummary{
			ID:             fmt.Sprintf("ART-ITEST-%s-%s", h.tag, name),
			Slug:           fmt.Sprintf("itest-%s-%s", h.tag, name),
			SlugLocked:     locked,
			Title:          "Uji " + name,
			Summary:        "Ringkasan uji",
			HeaderImageKey: header,
			Status:         status,
			PublishDate:    time.Now().In(wib).AddDate(0, 0, daysFromToday).Format("2006-01-02"),
		},
		Blocks: blocks,
	}
	if err := h.repo.CreateArticle(context.Background(), article); err != nil {
		h.t.Fatalf("CreateArticle %s: %v", name, err)
	}
	h.ids = append(h.ids, article.ID)
	return article
}

func contains(items []domain.ArticleSummary, id string) bool {
	return slices.ContainsFunc(items, func(a domain.ArticleSummary) bool { return a.ID == id })
}

// Tanggal terbit di masa depan = terjadwal: belum tampil di publik (daftar, halaman, maupun slug langsung).
func TestArticleVisibilityScheduledAndDraftAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	ctx := context.Background()
	today := h.create("hariini", domain.ArticlePublished, 0, true, "")
	yesterday := h.create("kemarin", domain.ArticlePublished, -1, true, "")
	scheduled := h.create("besok", domain.ArticlePublished, 1, true, "")
	draft := h.create("draf", domain.ArticleDraft, 0, false, "")

	all, err := h.repo.ListArticles(ctx, true, 0)
	if err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]struct {
		article *domain.Article
		visible bool
	}{
		"terbit hari ini":      {today, true},
		"terbit kemarin":       {yesterday, true},
		"terjadwal besok":      {scheduled, false},
		"draf walau hari ini":  {draft, false},
	} {
		if got := contains(all, want.article.ID); got != want.visible {
			t.Errorf("ListArticles(onlyPublished) %s: tampil=%v, want %v", name, got, want.visible)
		}
	}

	adminList, err := h.repo.ListArticles(ctx, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, a := range []*domain.Article{today, yesterday, scheduled, draft} {
		if !contains(adminList, a.ID) {
			t.Errorf("daftar admin harus memuat %s (semua status)", a.Slug)
		}
	}

	if _, err := h.repo.GetPublishedArticleBySlug(ctx, today.Slug); err != nil {
		t.Errorf("artikel terbit hari ini harus bisa dibuka lewat slug: %v", err)
	}
	for name, a := range map[string]*domain.Article{"terjadwal": scheduled, "draf": draft} {
		if _, err := h.repo.GetPublishedArticleBySlug(ctx, a.Slug); !errors.Is(err, domain.ErrNotFound) {
			t.Errorf("artikel %s lewat slug langsung harus ErrNotFound, galat = %v", name, err)
		}
	}
}

func TestPublishedArticlesPageAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	ctx := context.Background()
	h.create("a", domain.ArticlePublished, -2, true, "")
	h.create("b", domain.ArticlePublished, -1, true, "")
	h.create("c", domain.ArticlePublished, 1, true, "") // terjadwal: tidak dihitung
	h.create("d", domain.ArticleDraft, 0, false, "")    // draf: tidak dihitung

	everything, err := h.repo.ListArticles(ctx, true, 0)
	if err != nil {
		t.Fatal(err)
	}
	first, total, err := h.repo.ListPublishedArticlesPage(ctx, 1, 0)
	if err != nil {
		t.Fatal(err)
	}
	if total != len(everything) {
		t.Fatalf("total = %d, want %d (jumlah artikel yang tampil)", total, len(everything))
	}
	if len(first) != 1 || first[0].ID != everything[0].ID {
		t.Fatalf("halaman pertama harus berisi artikel terbaru %s, dapat %+v", everything[0].ID, first)
	}
	if len(everything) >= 2 {
		second, _, err := h.repo.ListPublishedArticlesPage(ctx, 1, 1)
		if err != nil {
			t.Fatal(err)
		}
		if len(second) != 1 || second[0].ID != everything[1].ID {
			t.Fatalf("offset 1 harus berisi artikel kedua %s, dapat %+v", everything[1].ID, second)
		}
	}
	beyond, _, err := h.repo.ListPublishedArticlesPage(ctx, 5, total+10)
	if err != nil || beyond == nil || len(beyond) != 0 {
		t.Fatalf("halaman di luar jangkauan harus slice kosong non-nil, dapat %v (%v)", beyond, err)
	}
}

func TestArticleSlugLockPersistsAndSlugConflictAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	ctx := context.Background()
	one := h.create("satu", domain.ArticleDraft, 0, false, "")
	two := h.create("dua", domain.ArticleDraft, 0, false, "")

	got, err := h.repo.GetArticle(ctx, one.ID)
	if err != nil || got.SlugLocked {
		t.Fatalf("draf baru harus tidak terkunci: %+v (%v)", got, err)
	}

	one.Slug, one.SlugLocked, one.Status = one.Slug+"-baru", true, domain.ArticlePublished
	if err := h.repo.UpdateArticle(ctx, one); err != nil {
		t.Fatal(err)
	}
	got, err = h.repo.GetArticle(ctx, one.ID)
	if err != nil || got.Slug != one.Slug || !got.SlugLocked {
		t.Fatalf("slug dan kunci slug harus tersimpan oleh UpdateArticle: %+v (%v)", got, err)
	}

	two.Slug = one.Slug // slug milik artikel lain
	if err := h.repo.UpdateArticle(ctx, two); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("slug ganda harus ErrConflict, galat = %v", err)
	}
}

func TestArticleImageKeysInUseByOthersAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	ctx := context.Background()
	keyHeader, keyBlock, keyOwn, keyFree := h.key(), h.key(), h.key(), h.key()
	other := h.create("lain", domain.ArticleDraft, 0, false, keyHeader,
		domain.ArticleBlock{Type: domain.ArticleBlockParagraph, Text: "teks"},
		domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: keyBlock})
	self := h.create("sendiri", domain.ArticleDraft, 0, false, keyOwn)

	used, err := h.repo.ArticleImageKeysInUseByOthers(ctx, self.ID, []string{keyHeader, keyBlock, keyOwn, keyFree})
	if err != nil {
		t.Fatal(err)
	}
	slices.Sort(used)
	want := []string{keyHeader, keyBlock}
	slices.Sort(want)
	if !slices.Equal(used, want) {
		t.Fatalf("kunci yang dipakai artikel lain = %v, want %v (header dan blok gambar milik artikel lain)", used, want)
	}

	own, err := h.repo.ArticleImageKeysInUseByOthers(ctx, other.ID, []string{keyHeader, keyBlock})
	if err != nil || len(own) != 0 {
		t.Fatalf("kunci milik artikel itu sendiri tidak dihitung sebagai milik orang lain: %v (%v)", own, err)
	}
	none, err := h.repo.ArticleImageKeysInUseByOthers(ctx, self.ID, nil)
	if err != nil || len(none) != 0 {
		t.Fatalf("tanpa kunci harus hasil kosong: %v (%v)", none, err)
	}
}

func TestReferencedImageKeysIncludesArticlePhotosAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	keyHeader, keyBlock := h.key(), h.key()
	h.create("rujukan", domain.ArticleDraft, 0, false, keyHeader,
		domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: keyBlock})

	keys, err := h.repo.ReferencedImageKeys(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{keyHeader, keyBlock} {
		if !slices.Contains(keys, want) {
			t.Errorf("ReferencedImageKeys harus memuat %s (header dan blok gambar artikel)", want)
		}
	}
}

// Baris lama atau tulisan langsung ke database bisa berisi isi JSON `null` (bukan `[]`). Satu baris
// seperti itu tidak boleh membuat query foto untuk SELURUH tabel gagal ("cannot extract elements
// from a scalar"), karena pembersih foto yatim bergantung padanya.
func TestArticleQueriesTolerateNullBodyAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	ctx := context.Background()
	id := fmt.Sprintf("ART-ITEST-%s-nol", h.tag)
	h.ids = append(h.ids, id)
	if _, err := h.db.ExecContext(ctx, `
		INSERT INTO cms_artikel (id_artikel, slug, judul, isi) VALUES ($1, $2, 'Uji isi null', 'null'::jsonb)`,
		id, "itest-"+h.tag+"-nol"); err != nil {
		t.Fatal(err)
	}

	if _, err := h.repo.ReferencedImageKeys(ctx); err != nil {
		t.Errorf("ReferencedImageKeys gagal karena satu baris berisi null: %v", err)
	}
	if _, err := h.repo.ArticleImageKeysInUseByOthers(ctx, "ART-LAIN", []string{h.key()}); err != nil {
		t.Errorf("ArticleImageKeysInUseByOthers gagal karena satu baris berisi null: %v", err)
	}
	article, err := h.repo.GetArticle(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if article.Blocks == nil || len(article.Blocks) != 0 {
		t.Errorf("isi null harus terbaca sebagai slice kosong non-nil, dapat %#v", article.Blocks)
	}
}

// Menyimpan artikel dengan Blocks nil harus menghasilkan isi `[]`, bukan `null`.
func TestCreateArticleStoresEmptyArrayForNilBlocksAgainstRealDB(t *testing.T) {
	h := newArticleDBHarness(t)
	article := h.create("nilblok", domain.ArticleDraft, 0, false, "")
	var kind string
	if err := h.db.QueryRowContext(context.Background(),
		`SELECT jsonb_typeof(isi) FROM cms_artikel WHERE id_artikel = $1`, article.ID).Scan(&kind); err != nil {
		t.Fatal(err)
	}
	if kind != "array" {
		t.Fatalf("isi tersimpan sebagai %q, want array", kind)
	}
	article.Blocks = nil
	if err := h.repo.UpdateArticle(context.Background(), article); err != nil {
		t.Fatal(err)
	}
	if err := h.db.QueryRowContext(context.Background(),
		`SELECT jsonb_typeof(isi) FROM cms_artikel WHERE id_artikel = $1`, article.ID).Scan(&kind); err != nil {
		t.Fatal(err)
	}
	if kind != "array" {
		t.Fatalf("setelah UpdateArticle isi tersimpan sebagai %q, want array", kind)
	}
}
