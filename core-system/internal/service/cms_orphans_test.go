package service

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"lembah-kopi/core-system/internal/domain"
)

const week = 7 * 24 * time.Hour

func orphanKey(folder, c string) string { return folder + "/" + strings.Repeat(c, 32) + ".webp" }

func storedObject(key string, age time.Duration, now time.Time) domain.StoredObject {
	return domain.StoredObject{Key: key, LastModified: now.Add(-age)}
}

var cleanupNow = time.Date(2026, 11, 21, 12, 0, 0, 0, time.UTC)

// Hanya foto yang (1) berpola kunci CMS, (2) tidak dirujuk konten mana pun, dan (3) cukup lama yang dihapus.
func TestCleanupOrphanImagesDeletesOnlyOldUnreferencedCMSPhotos(t *testing.T) {
	svc, repo, storage := newArticleService()
	repo.referenced = []string{articleKey("a")}
	oldOrphan := orphanKey("galeri", "b")
	storage.objects = []domain.StoredObject{
		storedObject(articleKey("a"), 30*24*time.Hour, cleanupNow),            // dirujuk: aman walau lama
		storedObject(oldOrphan, 10*24*time.Hour, cleanupNow),                  // yatim dan lama: dihapus
		storedObject(orphanKey("produk", "c"), 2*time.Hour, cleanupNow),       // yatim tetapi baru: mungkin sedang disunting
		storedObject("artikel/catatan.txt", 30*24*time.Hour, cleanupNow),      // bukan kunci CMS: tidak disentuh
		storedObject("lain/"+strings.Repeat("d", 32)+".webp", 30*24*time.Hour, cleanupNow), // folder asing: tidak disentuh
	}

	report, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow)
	if err != nil {
		t.Fatal(err)
	}
	if got := storage.deletedSorted(); len(got) != 1 || got[0] != oldOrphan {
		t.Fatalf("file terhapus = %v, want hanya %s", got, oldOrphan)
	}
	if report.Scanned != 3 || report.Referenced != 1 || report.SkippedRecent != 1 || len(report.Candidates) != 1 || report.Deleted != 1 {
		t.Fatalf("laporan salah: %+v", report)
	}
}

func TestCleanupOrphanImagesDryRunDeletesNothing(t *testing.T) {
	svc, repo, storage := newArticleService()
	repo.referenced = []string{articleKey("a")}
	storage.objects = []domain.StoredObject{
		storedObject(articleKey("a"), 30*24*time.Hour, cleanupNow),
		storedObject(orphanKey("galeri", "b"), 10*24*time.Hour, cleanupNow),
	}
	report, err := svc.CleanupOrphanImages(context.Background(), week, false, cleanupNow)
	if err != nil {
		t.Fatal(err)
	}
	if len(storage.deleted) != 0 || report.Deleted != 0 {
		t.Fatalf("dry-run tidak boleh menghapus apa pun, terhapus: %v", storage.deleted)
	}
	if len(report.Candidates) != 1 {
		t.Fatalf("dry-run tetap melaporkan kandidat: %+v", report)
	}
}

// Pengaman: kalau hampir semua foto tampak yatim, kemungkinan besar daftar rujukan yang salah
// (bukan fotonya), jadi pembersihan dibatalkan sebelum menghapus apa pun.
func TestCleanupOrphanImagesAbortsWhenTooManyLookOrphaned(t *testing.T) {
	svc, repo, storage := newArticleService()
	repo.referenced = []string{articleKey("a"), articleKey("b")}
	storage.objects = []domain.StoredObject{
		storedObject(articleKey("a"), 30*24*time.Hour, cleanupNow),
		storedObject(articleKey("b"), 30*24*time.Hour, cleanupNow),
	}
	for _, c := range []string{"1", "2", "3", "4", "5", "6", "7", "8", "9", "0"} {
		storage.objects = append(storage.objects, storedObject(orphanKey("galeri", c), 30*24*time.Hour, cleanupNow))
	}
	_, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow)
	if err == nil || !strings.Contains(err.Error(), "dibatalkan") {
		t.Fatalf("harus dibatalkan karena terlalu banyak yang tampak yatim, galat = %v", err)
	}
	if len(storage.deleted) != 0 {
		t.Fatalf("tidak boleh ada yang terhapus saat dibatalkan: %v", storage.deleted)
	}
}

func TestCleanupOrphanImagesAbortsOnSuspiciousOrFailedInputs(t *testing.T) {
	t.Run("tidak ada rujukan sama sekali padahal ada foto", func(t *testing.T) {
		svc, repo, storage := newArticleService()
		repo.referenced = nil
		storage.objects = []domain.StoredObject{storedObject(orphanKey("galeri", "b"), 30*24*time.Hour, cleanupNow)}
		if _, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow); err == nil {
			t.Fatal("tanpa rujukan sama sekali harus dibatalkan (database kosong/salah sambung?)")
		}
		if len(storage.deleted) != 0 {
			t.Fatalf("tidak boleh menghapus: %v", storage.deleted)
		}
	})
	t.Run("query rujukan gagal", func(t *testing.T) {
		svc, repo, storage := newArticleService()
		repo.refErr = errors.New("db mati")
		storage.objects = []domain.StoredObject{storedObject(orphanKey("galeri", "b"), 30*24*time.Hour, cleanupNow)}
		if _, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow); err == nil {
			t.Fatal("galat query rujukan harus menghentikan pembersihan")
		}
		if len(storage.deleted) != 0 {
			t.Fatalf("tidak boleh menghapus: %v", storage.deleted)
		}
	})
	t.Run("daftar storage gagal", func(t *testing.T) {
		svc, repo, storage := newArticleService()
		repo.referenced = []string{articleKey("a")}
		storage.listErr = errors.New("minio mati")
		if _, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow); err == nil {
			t.Fatal("galat daftar storage harus menghentikan pembersihan")
		}
		if len(storage.deleted) != 0 {
			t.Fatalf("tidak boleh menghapus: %v", storage.deleted)
		}
	})
	t.Run("storage belum dikonfigurasi", func(t *testing.T) {
		svc := NewCMSService(newFakeArticleRepo(), nil, nil)
		if _, err := svc.CleanupOrphanImages(context.Background(), week, true, cleanupNow); !errors.Is(err, domain.ErrUnavailable) {
			t.Fatalf("galat = %v, want ErrUnavailable", err)
		}
	})
}

func TestRunOrphanCleanupLoopCleansThenStopsOnCancel(t *testing.T) {
	svc, repo, storage := newArticleService()
	repo.referenced = []string{articleKey("a")}
	storage.objects = []domain.StoredObject{
		{Key: articleKey("a"), LastModified: time.Now().Add(-30 * 24 * time.Hour)},
		{Key: orphanKey("galeri", "b"), LastModified: time.Now().Add(-30 * 24 * time.Hour)},
	}

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		svc.RunOrphanCleanupLoop(ctx, 5*time.Millisecond, time.Hour, week)
		close(done)
	}()

	deadline := time.After(2 * time.Second)
	for storage.deletedCount() == 0 {
		select {
		case <-deadline:
			cancel()
			t.Fatal("pembersih tidak berjalan setelah jeda awal")
		case <-time.After(5 * time.Millisecond):
		}
	}
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("loop harus berhenti saat context dibatalkan")
	}
}
