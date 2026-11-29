package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"

	"lembah-kopi/core-system/internal/domain"
)

// Batas isi artikel (lihat spek bagian 5.8).
const (
	maxArticleBlocks     = 60
	maxArticleTitle      = 150
	maxArticleSummary    = 300
	maxArticleParagraph  = 5000
	maxArticleSubheading = 120
	maxArticleCaption    = 200
	maxSlugLength        = 80
)

// articleZone adalah zona waktu WIB, dipakai untuk tanggal terbit bawaan.
var articleZone = time.FixedZone("WIB", 7*3600)

// slugify membuat alamat artikel: huruf kecil ASCII dan angka, kata dipisah "-",
// maksimal 80 karakter; judul tanpa huruf/angka menjadi "artikel". Huruf beraksen ditransliterasi
// ke huruf dasarnya ("Café" menjadi "cafe"); huruf non-Latin dibuang.
func slugify(title string) string {
	var b strings.Builder
	pendingDash := false
	for _, r := range strings.ToLower(norm.NFD.String(title)) {
		if unicode.Is(unicode.Mn, r) {
			continue // tanda aksen hasil dekomposisi: dibuang, huruf dasarnya dipertahankan
		}
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			if pendingDash && b.Len() > 0 {
				b.WriteByte('-')
			}
			pendingDash = false
			b.WriteRune(r)
			continue
		}
		pendingDash = true
	}
	slug := b.String()
	if len(slug) > maxSlugLength {
		slug = strings.TrimRight(slug[:maxSlugLength], "-")
	}
	if slug == "" {
		return "artikel"
	}
	return slug
}

// validateArticle menormalkan artikel di tempat (trim, status dan tanggal bawaan, Blocks tidak nil,
// URL gambar dikosongkan karena hanya untuk respons) lalu memvalidasinya.
// Semua galat membungkus domain.ErrInvalid.
func validateArticle(article *domain.Article) error {
	article.Title = strings.TrimSpace(article.Title)
	article.Summary = strings.TrimSpace(article.Summary)
	article.HeaderImageKey = strings.TrimSpace(article.HeaderImageKey)
	article.HeaderImageURL = ""
	article.Status = strings.TrimSpace(article.Status)
	article.PublishDate = strings.TrimSpace(article.PublishDate)

	if article.Title == "" {
		return fmt.Errorf("%w: judul artikel wajib diisi", domain.ErrInvalid)
	}
	if utf8.RuneCountInString(article.Title) > maxArticleTitle {
		return fmt.Errorf("%w: judul artikel maksimal %d karakter", domain.ErrInvalid, maxArticleTitle)
	}
	if utf8.RuneCountInString(article.Summary) > maxArticleSummary {
		return fmt.Errorf("%w: ringkasan maksimal %d karakter", domain.ErrInvalid, maxArticleSummary)
	}

	switch article.Status {
	case "":
		article.Status = domain.ArticleDraft
	case domain.ArticleDraft, domain.ArticlePublished:
	default:
		return fmt.Errorf("%w: status harus DRAF atau TERBIT", domain.ErrInvalid)
	}

	if article.PublishDate == "" {
		article.PublishDate = time.Now().In(articleZone).Format("2006-01-02")
	} else if _, err := time.Parse("2006-01-02", article.PublishDate); err != nil {
		return fmt.Errorf("%w: tanggal terbit harus berformat YYYY-MM-DD", domain.ErrInvalid)
	}

	if err := validateImageKey(article.HeaderImageKey, domain.UploadFolderArticle, false); err != nil {
		return err
	}

	if len(article.Blocks) > maxArticleBlocks {
		return fmt.Errorf("%w: artikel maksimal %d blok", domain.ErrInvalid, maxArticleBlocks)
	}
	blocks := make([]domain.ArticleBlock, 0, len(article.Blocks))
	hasParagraph := false
	for i, block := range article.Blocks {
		n := i + 1
		switch block.Type {
		case domain.ArticleBlockParagraph:
			text := strings.TrimSpace(block.Text)
			if text == "" {
				return fmt.Errorf("%w: blok ke-%d: paragraf tidak boleh kosong", domain.ErrInvalid, n)
			}
			if utf8.RuneCountInString(text) > maxArticleParagraph {
				return fmt.Errorf("%w: blok ke-%d: paragraf maksimal %d karakter", domain.ErrInvalid, n, maxArticleParagraph)
			}
			hasParagraph = true
			blocks = append(blocks, domain.ArticleBlock{Type: block.Type, Text: text})
		case domain.ArticleBlockSubheading:
			text := strings.TrimSpace(block.Text)
			if text == "" {
				return fmt.Errorf("%w: blok ke-%d: subjudul tidak boleh kosong", domain.ErrInvalid, n)
			}
			if utf8.RuneCountInString(text) > maxArticleSubheading {
				return fmt.Errorf("%w: blok ke-%d: subjudul maksimal %d karakter", domain.ErrInvalid, n, maxArticleSubheading)
			}
			blocks = append(blocks, domain.ArticleBlock{Type: block.Type, Text: text})
		case domain.ArticleBlockImage:
			key := strings.TrimSpace(block.ImageKey)
			caption := strings.TrimSpace(block.Caption)
			if key == "" {
				return fmt.Errorf("%w: blok ke-%d: foto belum diunggah", domain.ErrInvalid, n)
			}
			if err := validateImageKey(key, domain.UploadFolderArticle, true); err != nil {
				return fmt.Errorf("%w: blok ke-%d: foto tidak valid, unggah ulang fotonya", domain.ErrInvalid, n)
			}
			if utf8.RuneCountInString(caption) > maxArticleCaption {
				return fmt.Errorf("%w: blok ke-%d: keterangan gambar maksimal %d karakter", domain.ErrInvalid, n, maxArticleCaption)
			}
			blocks = append(blocks, domain.ArticleBlock{Type: block.Type, ImageKey: key, Caption: caption})
		default:
			return fmt.Errorf("%w: blok ke-%d: tipe blok %q tidak dikenal", domain.ErrInvalid, n, block.Type)
		}
	}
	article.Blocks = blocks

	if article.Status == domain.ArticlePublished {
		if article.Summary == "" {
			return fmt.Errorf("%w: ringkasan wajib diisi untuk artikel terbit", domain.ErrInvalid)
		}
		if article.HeaderImageKey == "" {
			return fmt.Errorf("%w: gambar header wajib untuk artikel terbit", domain.ErrInvalid)
		}
		if !hasParagraph {
			return fmt.Errorf("%w: artikel terbit minimal punya satu paragraf", domain.ErrInvalid)
		}
	}
	return nil
}

// articleImageKeys mengumpulkan kunci foto unik yang dipakai artikel (header + blok gambar).
func articleImageKeys(article *domain.Article) map[string]struct{} {
	keys := make(map[string]struct{})
	if article.HeaderImageKey != "" {
		keys[article.HeaderImageKey] = struct{}{}
	}
	for _, block := range article.Blocks {
		if block.Type == domain.ArticleBlockImage && block.ImageKey != "" {
			keys[block.ImageKey] = struct{}{}
		}
	}
	return keys
}

// ---------- Artikel: kasus penggunaan ----------

// maxSlugAttempts membatasi percobaan akhiran -2, -3, ... saat slug bentrok.
const maxSlugAttempts = 50

// ListArticles mengembalikan ringkasan semua artikel (semua status) untuk dashboard.
func (s *CMSService) ListArticles(ctx context.Context) ([]domain.ArticleSummary, error) {
	items, err := s.repository.ListArticles(ctx, false, 0)
	if err != nil {
		return nil, err
	}
	return s.articleSummaries(items), nil
}

// ListPublicArticles mengembalikan satu halaman artikel yang tampil (TERBIT dan tanggalnya sudah tiba),
// terbaru dulu, untuk halaman /artikel. page 0 = 1; pageSize 0 = 9; pageSize maksimal 50.
func (s *CMSService) ListPublicArticles(ctx context.Context, page, pageSize int) (*domain.Page[domain.ArticleSummary], error) {
	if pageSize == 0 {
		pageSize = defaultPublicArticlePageSize
	}
	if pageSize > maxPublicArticlePageSize {
		return nil, fmt.Errorf("%w: page_size maksimal %d", domain.ErrInvalid, maxPublicArticlePageSize)
	}
	page, pageSize, offset, err := pagination(page, pageSize)
	if err != nil {
		return nil, err
	}
	items, total, err := s.repository.ListPublishedArticlesPage(ctx, pageSize, offset)
	if err != nil {
		return nil, err
	}
	return &domain.Page[domain.ArticleSummary]{Items: s.articleSummaries(items), Total: total, Page: page, PageSize: pageSize}, nil
}

func (s *CMSService) GetArticle(ctx context.Context, id string) (*domain.Article, error) {
	article, err := s.repository.GetArticle(ctx, id)
	if err != nil {
		return nil, err
	}
	s.decorateArticle(article)
	return article, nil
}

// GetPublicArticle hanya menemukan artikel TERBIT; draf dan slug tak dikenal sama-sama ErrNotFound.
func (s *CMSService) GetPublicArticle(ctx context.Context, slug string) (*domain.Article, error) {
	article, err := s.repository.GetPublishedArticleBySlug(ctx, slug)
	if err != nil {
		return nil, err
	}
	s.decorateArticle(article)
	return article, nil
}

// slugCandidate: percobaan ke-1 memakai slug dasar, berikutnya dengan akhiran -2, -3, dst.
func slugCandidate(base string, attempt int) string {
	if attempt <= 1 {
		return base
	}
	return fmt.Sprintf("%s-%d", base, attempt)
}

// slugBelongsToTitle: slug sudah sesuai judul bila sama dengan slug dasar atau slug dasar + akhiran -N,
// sehingga menyimpan ulang tanpa mengganti judul tidak membuat slug berpindah-pindah.
func slugBelongsToTitle(slug, base string) bool {
	if slug == base {
		return true
	}
	suffix, ok := strings.CutPrefix(slug, base+"-")
	if !ok || suffix == "" {
		return false
	}
	for _, r := range suffix {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// ensurePhotosNotUsedByOthers menolak foto yang sudah dirujuk artikel lain: menghapus salah satu
// artikel akan menghapus file yang masih dipakai artikel yang lain.
func (s *CMSService) ensurePhotosNotUsedByOthers(ctx context.Context, article *domain.Article) error {
	keys := make([]string, 0, len(articleImageKeys(article)))
	for key := range articleImageKeys(article) {
		keys = append(keys, key)
	}
	if len(keys) == 0 {
		return nil
	}
	used, err := s.repository.ArticleImageKeysInUseByOthers(ctx, article.ID, keys)
	if err != nil {
		return err
	}
	if len(used) > 0 {
		return fmt.Errorf("%w: foto sudah dipakai artikel lain; unggah ulang fotonya untuk artikel ini", domain.ErrInvalid)
	}
	return nil
}

// CreateArticle membuat slug dari judul; bila bentrok dicoba akhiran -2, -3, dst. Artikel yang
// langsung dibuat sebagai TERBIT alamatnya langsung terkunci.
func (s *CMSService) CreateArticle(ctx context.Context, article *domain.Article) (*domain.Article, error) {
	if err := validateArticle(article); err != nil {
		return nil, err
	}
	id, err := newIdentifier("ART-")
	if err != nil {
		return nil, err
	}
	article.ID = id
	if err := s.ensurePhotosNotUsedByOthers(ctx, article); err != nil {
		return nil, err
	}
	article.SlugLocked = article.Status == domain.ArticlePublished
	base := slugify(article.Title)
	for attempt := 1; attempt <= maxSlugAttempts; attempt++ {
		article.Slug = slugCandidate(base, attempt)
		err = s.repository.CreateArticle(ctx, article)
		if err == nil {
			s.decorateArticle(article)
			return article, nil
		}
		if !errors.Is(err, domain.ErrConflict) {
			return nil, err
		}
	}
	return nil, fmt.Errorf("%w: alamat artikel untuk judul ini sudah terpakai, ubah judulnya sedikit", domain.ErrConflict)
}

// UpdateArticle: alamat (slug) mengikuti judul selama artikel belum pernah terbit, lalu terkunci saat
// pertama terbit dan tidak berubah lagi (tautan yang sudah dibagikan tidak boleh putus). Dari storage
// hanya dihapus foto yang tidak lagi dirujuk sama sekali (header maupun blok).
func (s *CMSService) UpdateArticle(ctx context.Context, article *domain.Article) (*domain.Article, error) {
	if err := validateArticle(article); err != nil {
		return nil, err
	}
	previous, err := s.repository.GetArticle(ctx, article.ID)
	if err != nil {
		return nil, err
	}
	if err := s.ensurePhotosNotUsedByOthers(ctx, article); err != nil {
		return nil, err
	}

	article.Slug, article.SlugLocked = previous.Slug, previous.SlugLocked
	regenerate := false
	if !previous.SlugLocked {
		regenerate = !slugBelongsToTitle(previous.Slug, slugify(article.Title))
		article.SlugLocked = article.Status == domain.ArticlePublished
	}
	if regenerate {
		base := slugify(article.Title)
		for attempt := 1; ; attempt++ {
			article.Slug = slugCandidate(base, attempt)
			err = s.repository.UpdateArticle(ctx, article)
			if err == nil {
				break
			}
			if !errors.Is(err, domain.ErrConflict) || attempt >= maxSlugAttempts {
				return nil, err
			}
		}
	} else if err := s.repository.UpdateArticle(ctx, article); err != nil {
		return nil, err
	}
	stillUsed := articleImageKeys(article)
	for key := range articleImageKeys(previous) {
		if _, keep := stillUsed[key]; !keep {
			s.removeImage(ctx, key)
		}
	}
	return s.GetArticle(ctx, article.ID)
}

// DeleteArticle menghapus artikel beserta semua fotonya di storage.
func (s *CMSService) DeleteArticle(ctx context.Context, id string) error {
	previous, err := s.repository.GetArticle(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repository.DeleteArticle(ctx, id); err != nil {
		return err
	}
	for key := range articleImageKeys(previous) {
		s.removeImage(ctx, key)
	}
	return nil
}

// articleSummaries mengisi URL header dan memastikan hasil tidak pernah nil (JSON menjadi []).
func (s *CMSService) articleSummaries(items []domain.ArticleSummary) []domain.ArticleSummary {
	if items == nil {
		return []domain.ArticleSummary{}
	}
	for i := range items {
		items[i].HeaderImageURL = s.imageURL(items[i].HeaderImageKey)
	}
	return items
}

// decorateArticle mengisi URL gambar dan memastikan Blocks tidak nil.
func (s *CMSService) decorateArticle(article *domain.Article) {
	article.HeaderImageURL = s.imageURL(article.HeaderImageKey)
	if article.Blocks == nil {
		article.Blocks = []domain.ArticleBlock{}
	}
	for i := range article.Blocks {
		if article.Blocks[i].Type == domain.ArticleBlockImage {
			article.Blocks[i].ImageURL = s.imageURL(article.Blocks[i].ImageKey)
		}
	}
}
