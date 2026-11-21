package service

import (
	"errors"
	"regexp"
	"strings"
	"testing"

	"lembah-kopi/core-system/internal/domain"
)

// articleKey membuat kunci foto artikel yang valid; c harus satu karakter heksadesimal.
func articleKey(c string) string { return "artikel/" + strings.Repeat(c, 32) + ".webp" }

func publishedArticle() *domain.Article {
	return &domain.Article{
		ArticleSummary: domain.ArticleSummary{
			Title:          "Panen Raya Ceri Merah",
			Summary:        "Ringkasan singkat kegiatan.",
			HeaderImageKey: articleKey("a"),
			Status:         domain.ArticlePublished,
			PublishDate:    "2026-11-21",
		},
		Blocks: []domain.ArticleBlock{{Type: domain.ArticleBlockParagraph, Text: "Isi paragraf."}},
	}
}

func TestSlugify(t *testing.T) {
	tests := []struct{ name, in, want string }{
		{"huruf kecil dan tanda hubung", "Panen Raya Ceri Merah!", "panen-raya-ceri-merah"},
		{"tanda baca beruntun dirapikan", "  --Hello,   World--  ", "hello-world"},
		{"simbol di tengah", "Kopi & Teh", "kopi-teh"},
		{"angka dipertahankan", "Rencana 2026", "rencana-2026"},
		{"hanya emoji menjadi artikel", "🌱🌱", "artikel"},
		{"kosong menjadi artikel", "", "artikel"},
		{"spasi saja menjadi artikel", "   ", "artikel"},
		{"huruf beraksen ditransliterasi", "Café Arábica", "cafe-arabica"},
		{"huruf beraksen lain ditransliterasi", "Kopi Ñandú Über Çiğ", "kopi-nandu-uber-cig"},
		{"huruf non-latin dibuang", "Kopi 咖啡 Glodogan", "kopi-glodogan"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := slugify(tt.in); got != tt.want {
				t.Fatalf("slugify(%q) = %q, want %q", tt.in, got, tt.want)
			}
		})
	}

	t.Run("judul panjang dipotong tanpa tanda hubung di ujung", func(t *testing.T) {
		got := slugify(strings.Repeat("kopi ", 60))
		if len(got) > 80 || strings.HasSuffix(got, "-") || strings.HasPrefix(got, "-") {
			t.Fatalf("slug %q (len %d) harus maksimal 80 karakter tanpa tanda hubung di ujung", got, len(got))
		}
	})
}

func TestValidateArticle(t *testing.T) {
	tests := []struct {
		name    string
		mutate  func(*domain.Article)
		wantErr string // potongan pesan (huruf kecil); kosong berarti harus valid
	}{
		{"terbit lengkap valid", func(a *domain.Article) {}, ""},
		{"judul kosong", func(a *domain.Article) { a.Title = "   " }, "judul"},
		{"judul 151 karakter", func(a *domain.Article) { a.Title = strings.Repeat("a", 151) }, "judul"},
		{"ringkasan 301 karakter", func(a *domain.Article) { a.Summary = strings.Repeat("a", 301) }, "ringkasan"},
		{"terbit tanpa ringkasan", func(a *domain.Article) { a.Summary = " " }, "ringkasan wajib"},
		{"terbit tanpa header", func(a *domain.Article) { a.HeaderImageKey = "" }, "header"},
		{"terbit hanya subjudul", func(a *domain.Article) {
			a.Blocks = []domain.ArticleBlock{{Type: domain.ArticleBlockSubheading, Text: "Bagian"}}
		}, "paragraf"},
		{"terbit tanpa blok", func(a *domain.Article) { a.Blocks = nil }, "paragraf"},
		{"61 blok", func(a *domain.Article) {
			a.Blocks = make([]domain.ArticleBlock, 61)
			for i := range a.Blocks {
				a.Blocks[i] = domain.ArticleBlock{Type: domain.ArticleBlockParagraph, Text: "x"}
			}
		}, "60 blok"},
		{"tipe blok tak dikenal", func(a *domain.Article) {
			a.Blocks = append(a.Blocks, domain.ArticleBlock{Type: "video", Text: "x"})
		}, "tipe blok"},
		{"paragraf kosong", func(a *domain.Article) {
			a.Blocks = append(a.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockParagraph, Text: "  "})
		}, "kosong"},
		{"paragraf 5001 karakter", func(a *domain.Article) {
			a.Blocks = append(a.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockParagraph, Text: strings.Repeat("a", 5001)})
		}, "5000"},
		{"subjudul 121 karakter", func(a *domain.Article) {
			a.Blocks = append(a.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockSubheading, Text: strings.Repeat("a", 121)})
		}, "120"},
		{"keterangan gambar 201 karakter", func(a *domain.Article) {
			a.Blocks = append(a.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: articleKey("b"), Caption: strings.Repeat("a", 201)})
		}, "200"},
		{"status tak dikenal", func(a *domain.Article) { a.Status = "ARSIP" }, "status"},
		{"format tanggal salah", func(a *domain.Article) { a.PublishDate = "21-11-2026" }, "tanggal"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			article := publishedArticle()
			tt.mutate(article)
			err := validateArticle(article)
			if tt.wantErr == "" {
				if err != nil {
					t.Fatalf("seharusnya valid, galat: %v", err)
				}
				return
			}
			if !errors.Is(err, domain.ErrInvalid) {
				t.Fatalf("galat = %v, want membungkus ErrInvalid", err)
			}
			if !strings.Contains(strings.ToLower(err.Error()), tt.wantErr) {
				t.Fatalf("pesan %q harus memuat %q", err.Error(), tt.wantErr)
			}
		})
	}
}

func TestValidateArticleNormalizesDraft(t *testing.T) {
	article := &domain.Article{ArticleSummary: domain.ArticleSummary{Title: "  Catatan Awal  "}}
	if err := validateArticle(article); err != nil {
		t.Fatalf("draf yang hanya berjudul harus valid: %v", err)
	}
	if article.Title != "Catatan Awal" {
		t.Fatalf("judul harus di-trim, dapat %q", article.Title)
	}
	if article.Status != domain.ArticleDraft {
		t.Fatalf("status kosong harus menjadi DRAF, dapat %q", article.Status)
	}
	if article.Blocks == nil {
		t.Fatal("Blocks tidak boleh nil")
	}
	if !regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`).MatchString(article.PublishDate) {
		t.Fatalf("tanggal terbit bawaan harus YYYY-MM-DD, dapat %q", article.PublishDate)
	}
}

func TestValidateArticleDropsStoredURLs(t *testing.T) {
	article := publishedArticle()
	article.HeaderImageURL = "http://minio/header"
	article.Blocks = append(article.Blocks, domain.ArticleBlock{
		Type: domain.ArticleBlockImage, ImageKey: articleKey("b"), ImageURL: "http://minio/b", Caption: "Foto",
	})
	if err := validateArticle(article); err != nil {
		t.Fatal(err)
	}
	if article.HeaderImageURL != "" || article.Blocks[1].ImageURL != "" {
		t.Fatal("URL gambar hanya untuk respons; harus dikosongkan sebelum disimpan")
	}
}

func TestValidateArticleImageKeys(t *testing.T) {
	bad := []string{
		"galeri/" + strings.Repeat("a", 32) + ".webp",
		"http://minio/lembah-kopi/" + articleKey("a"),
		"artikel/../hero/" + strings.Repeat("a", 32) + ".webp",
		"artikel/" + strings.Repeat("a", 32) + ".png",
		"artikel/" + strings.Repeat("a", 31) + ".webp",
	}
	for _, key := range bad {
		t.Run("blok gambar "+key, func(t *testing.T) {
			article := publishedArticle()
			article.Blocks = append(article.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: key})
			if err := validateArticle(article); !errors.Is(err, domain.ErrInvalid) {
				t.Fatalf("kunci %q harus ditolak dengan ErrInvalid, galat = %v", key, err)
			}
		})
		t.Run("header "+key, func(t *testing.T) {
			article := publishedArticle()
			article.HeaderImageKey = key
			if err := validateArticle(article); !errors.Is(err, domain.ErrInvalid) {
				t.Fatalf("kunci header %q harus ditolak dengan ErrInvalid, galat = %v", key, err)
			}
		})
	}

	t.Run("blok gambar tanpa kunci", func(t *testing.T) {
		article := publishedArticle()
		article.Blocks = append(article.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockImage})
		if err := validateArticle(article); !errors.Is(err, domain.ErrInvalid) {
			t.Fatalf("galat = %v, want ErrInvalid", err)
		}
	})
	t.Run("kunci artikel valid diterima", func(t *testing.T) {
		article := publishedArticle()
		article.Blocks = append(article.Blocks, domain.ArticleBlock{Type: domain.ArticleBlockImage, ImageKey: articleKey("b"), Caption: "Foto"})
		if err := validateArticle(article); err != nil {
			t.Fatalf("seharusnya valid: %v", err)
		}
	})
}

func TestArticleImageKeys(t *testing.T) {
	article := publishedArticle() // header = articleKey("a")
	article.Blocks = []domain.ArticleBlock{
		{Type: domain.ArticleBlockParagraph, Text: "teks"},
		{Type: domain.ArticleBlockImage, ImageKey: articleKey("a")}, // sama dengan header
		{Type: domain.ArticleBlockImage, ImageKey: articleKey("b")},
		{Type: domain.ArticleBlockSubheading, Text: "bagian"},
	}
	keys := articleImageKeys(article)
	if len(keys) != 2 {
		t.Fatalf("harus 2 kunci unik, dapat %d: %v", len(keys), keys)
	}
	for _, want := range []string{articleKey("a"), articleKey("b")} {
		if _, ok := keys[want]; !ok {
			t.Fatalf("kunci %s hilang dari %v", want, keys)
		}
	}
	if got := articleImageKeys(&domain.Article{}); len(got) != 0 {
		t.Fatalf("artikel kosong tidak punya kunci, dapat %v", got)
	}
}

// Review akhir minor #5: semua galat blok memakai awalan yang sama: "data tidak valid: blok ke-N: ...".
func TestValidateArticleBlockErrorsShareOnePrefix(t *testing.T) {
	cases := map[string]domain.ArticleBlock{
		"gambar kunci salah": {Type: domain.ArticleBlockImage, ImageKey: "galeri/" + strings.Repeat("a", 32) + ".webp"},
		"gambar tanpa kunci": {Type: domain.ArticleBlockImage},
		"paragraf kosong":    {Type: domain.ArticleBlockParagraph, Text: " "},
		"tipe tak dikenal":   {Type: "video", Text: "x"},
	}
	for name, block := range cases {
		t.Run(name, func(t *testing.T) {
			article := publishedArticle()
			article.Blocks = append(article.Blocks, block)
			err := validateArticle(article)
			if err == nil || !strings.HasPrefix(err.Error(), "data tidak valid: blok ke-2: ") {
				t.Fatalf("pesan = %v, want awalan \"data tidak valid: blok ke-2: \"", err)
			}
		})
	}
}
