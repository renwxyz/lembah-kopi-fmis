package service

import (
	"context"
	"errors"
	"strings"
	"testing"

	"lembah-kopi/core-system/internal/domain"
)

func draftNamed(title string) *domain.Article {
	return &domain.Article{ArticleSummary: domain.ArticleSummary{Title: title}}
}

func publishedWith(id, title string) *domain.Article {
	a := publishedArticle()
	a.ID, a.Title = id, title
	return a
}

// Alamat artikel mengikuti judul selama artikel belum pernah terbit, lalu terkunci saat pertama terbit
// (tautan yang sudah dibagikan tidak boleh putus).
func TestDraftSlugFollowsTitleUntilFirstPublish(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()

	created, err := svc.CreateArticle(ctx, draftNamed("Coba"))
	if err != nil {
		t.Fatal(err)
	}
	if created.Slug != "coba" || created.SlugLocked {
		t.Fatalf("draf baru: slug %q terkunci=%v, want coba/tidak terkunci", created.Slug, created.SlugLocked)
	}

	draft := draftNamed("Panen Raya")
	draft.ID = created.ID
	updated, err := svc.UpdateArticle(ctx, draft)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Slug != "panen-raya" || updated.SlugLocked {
		t.Fatalf("draf yang diganti judulnya: slug %q terkunci=%v, want panen-raya/tidak terkunci", updated.Slug, updated.SlugLocked)
	}

	published, err := svc.UpdateArticle(ctx, publishedWith(created.ID, "Panen Raya Ceri Merah"))
	if err != nil {
		t.Fatal(err)
	}
	if published.Slug != "panen-raya-ceri-merah" || !published.SlugLocked {
		t.Fatalf("saat pertama terbit: slug %q terkunci=%v, want panen-raya-ceri-merah/terkunci", published.Slug, published.SlugLocked)
	}

	renamed, err := svc.UpdateArticle(ctx, publishedWith(created.ID, "Judul Lain Sama Sekali"))
	if err != nil {
		t.Fatal(err)
	}
	if renamed.Slug != "panen-raya-ceri-merah" {
		t.Fatalf("slug terbit tidak boleh berubah, dapat %q", renamed.Slug)
	}
}

func TestCreatePublishedLocksSlugImmediately(t *testing.T) {
	svc, _, _ := newArticleService()
	created, err := svc.CreateArticle(context.Background(), publishedWith("", "Laporan Panen"))
	if err != nil {
		t.Fatal(err)
	}
	if created.Slug != "laporan-panen" || !created.SlugLocked {
		t.Fatalf("slug %q terkunci=%v, want laporan-panen/terkunci", created.Slug, created.SlugLocked)
	}
}

func TestUnpublishedArticleKeepsLockedSlug(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()
	created, err := svc.CreateArticle(ctx, publishedWith("", "Laporan Panen"))
	if err != nil {
		t.Fatal(err)
	}
	back := publishedWith(created.ID, "Judul Baru Total")
	back.Status = domain.ArticleDraft
	updated, err := svc.UpdateArticle(ctx, back)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Slug != "laporan-panen" || !updated.SlugLocked {
		t.Fatalf("artikel yang pernah terbit tetap terkunci: slug %q terkunci=%v", updated.Slug, updated.SlugLocked)
	}
}

// Menyimpan ulang draf tanpa mengubah judul tidak boleh membuat slug berpindah-pindah (-2 menjadi biasa).
func TestDraftSlugKeepsSuffixWhenTitleUnchanged(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()
	if _, err := svc.CreateArticle(ctx, draftNamed("Kembar")); err != nil {
		t.Fatal(err)
	}
	second, err := svc.CreateArticle(ctx, draftNamed("Kembar"))
	if err != nil {
		t.Fatal(err)
	}
	if second.Slug != "kembar-2" {
		t.Fatalf("slug kedua = %q, want kembar-2", second.Slug)
	}

	again := draftNamed("Kembar")
	again.ID = second.ID
	saved, err := svc.UpdateArticle(ctx, again)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Slug != "kembar-2" {
		t.Fatalf("simpan ulang tanpa ganti judul: slug = %q, want kembar-2", saved.Slug)
	}
}

func TestDraftRenameToTakenTitleGetsSuffix(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()
	if _, err := svc.CreateArticle(ctx, draftNamed("Alpha")); err != nil {
		t.Fatal(err)
	}
	beta, err := svc.CreateArticle(ctx, draftNamed("Beta"))
	if err != nil {
		t.Fatal(err)
	}
	rename := draftNamed("Alpha")
	rename.ID = beta.ID
	saved, err := svc.UpdateArticle(ctx, rename)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Slug != "alpha-2" {
		t.Fatalf("slug = %q, want alpha-2", saved.Slug)
	}
}

// Review akhir minor #10: foto milik artikel lain tidak boleh dirujuk (menghapus salah satunya akan
// menghapus file yang dipakai artikel lain).
func TestArticleRejectsPhotoUsedByAnotherArticle(t *testing.T) {
	svc, _, _ := newArticleService()
	ctx := context.Background()

	first := publishedArticle() // header a
	first.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))}
	created, err := svc.CreateArticle(ctx, first)
	if err != nil {
		t.Fatal(err)
	}

	second := publishedArticle()
	second.Title = "Artikel Lain"
	second.HeaderImageKey = articleKey("c")
	second.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))} // b sudah dipakai artikel pertama
	_, err = svc.CreateArticle(ctx, second)
	if !errors.Is(err, domain.ErrInvalid) || !strings.Contains(strings.ToLower(err.Error()), "artikel lain") {
		t.Fatalf("galat = %v, want ErrInvalid yang menyebut artikel lain", err)
	}

	// Artikel yang sama boleh terus memakai fotonya sendiri.
	again := publishedArticle()
	again.ID = created.ID
	again.Blocks = []domain.ArticleBlock{paragraphBlock(), imageBlock(articleKey("b"))}
	if _, err := svc.UpdateArticle(ctx, again); err != nil {
		t.Fatalf("artikel boleh memakai fotonya sendiri: %v", err)
	}
}

func TestListPublicArticlesPaginates(t *testing.T) {
	svc, repo, _ := newArticleService()
	ctx := context.Background()

	page, err := svc.ListPublicArticles(ctx, 2, 9)
	if err != nil {
		t.Fatal(err)
	}
	if got := repo.pageCalls[len(repo.pageCalls)-1]; got != (articlePageCall{limit: 9, offset: 9}) {
		t.Fatalf("query halaman = %+v, want limit 9 offset 9", got)
	}
	if page.Page != 2 || page.PageSize != 9 || page.Total != 25 || page.Items == nil || len(page.Items) != 1 {
		t.Fatalf("hasil halaman salah: %+v", page)
	}
	if page.Items[0].HeaderImageURL != "http://minio/lembah-kopi/"+articleKey("a") {
		t.Fatalf("URL header kartu harus terisi, dapat %q", page.Items[0].HeaderImageURL)
	}

	page, err = svc.ListPublicArticles(ctx, 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	if page.Page != 1 || page.PageSize != 9 {
		t.Fatalf("bawaan: halaman %d ukuran %d, want 1 dan 9", page.Page, page.PageSize)
	}

	for _, bad := range [][2]int{{1, 51}, {-1, 9}, {1, -3}} {
		if _, err := svc.ListPublicArticles(ctx, bad[0], bad[1]); !errors.Is(err, domain.ErrInvalid) {
			t.Fatalf("halaman %d ukuran %d harus ErrInvalid, galat = %v", bad[0], bad[1], err)
		}
	}
}
