package service

import (
	"context"
	"fmt"
	"log/slog"
	"sort"
	"time"

	"lembah-kopi/core-system/internal/domain"
)

// Pengaman pembersih foto yatim (foto yang diunggah tetapi tidak pernah dipakai konten).
const (
	// orphanSanityMinScanned: batas jumlah foto sebelum pengaman "terlalu banyak yatim" berlaku.
	orphanSanityMinScanned = 10
)

// OrphanImageReport meringkas satu kali pemindaian foto yatim.
type OrphanImageReport struct {
	Scanned       int      // foto CMS di storage (kunci berpola hero|produk|galeri|artikel/<32 hex>.webp)
	Referenced    int      // yang masih dirujuk konten CMS
	SkippedRecent int      // tak dirujuk tetapi masih baru: mungkin sedang disunting admin
	Candidates    []string // tak dirujuk dan cukup lama: kandidat hapus
	Deleted       int      // yang benar-benar terhapus (0 pada dry-run)
}

// CleanupOrphanImages menghapus foto di storage yang tidak dirujuk konten CMS mana pun (hero, produk,
// galeri, header/blok artikel) dan sudah lebih tua dari minAge. apply=false hanya melaporkan (dry-run).
//
// Penghapusan file bersifat permanen, jadi dijaga berlapis: hanya kunci berpola resmi yang disentuh;
// foto baru dilewati (admin mungkin sedang menyunting dan belum menekan Simpan); dan seluruh proses
// dibatalkan sebelum menghapus apa pun bila hasilnya janggal (tidak ada rujukan sama sekali, atau lebih
// dari separuh foto tampak yatim), karena itu lebih mungkin tanda daftar rujukan yang salah daripada
// tanda banyak foto yatim sungguhan.
func (s *CMSService) CleanupOrphanImages(ctx context.Context, minAge time.Duration, apply bool, now time.Time) (*OrphanImageReport, error) {
	if s.storage == nil {
		return nil, fmt.Errorf("%w: penyimpanan foto belum dikonfigurasi", domain.ErrUnavailable)
	}
	keys, err := s.repository.ReferencedImageKeys(ctx)
	if err != nil {
		return nil, fmt.Errorf("baca kunci foto yang dirujuk: %w", err)
	}
	referenced := make(map[string]struct{}, len(keys))
	for _, key := range keys {
		referenced[key] = struct{}{}
	}

	folders := make([]string, 0, len(uploadFolders))
	for folder := range uploadFolders {
		folders = append(folders, folder)
	}
	sort.Strings(folders)

	report := &OrphanImageReport{}
	for _, folder := range folders {
		objects, err := s.storage.List(ctx, folder+"/")
		if err != nil {
			return nil, fmt.Errorf("daftar foto di storage (%s): %w", folder, err)
		}
		for _, object := range objects {
			if !imageKeyPattern.MatchString(object.Key) {
				continue // bukan foto CMS: tidak pernah disentuh
			}
			report.Scanned++
			if _, ok := referenced[object.Key]; ok {
				report.Referenced++
				continue
			}
			if now.Sub(object.LastModified) < minAge {
				report.SkippedRecent++
				continue
			}
			report.Candidates = append(report.Candidates, object.Key)
		}
	}

	if report.Scanned > 0 && len(keys) == 0 {
		return report, fmt.Errorf("%w: pembersihan dibatalkan: ada %d foto tetapi tidak ada satu pun rujukan di database (salah sambung atau database kosong?)",
			domain.ErrConflict, report.Scanned)
	}
	if report.Scanned >= orphanSanityMinScanned && len(report.Candidates)*2 > report.Scanned {
		return report, fmt.Errorf("%w: pembersihan dibatalkan: %d dari %d foto tampak yatim (lebih dari separuh), periksa dulu secara manual",
			domain.ErrConflict, len(report.Candidates), report.Scanned)
	}

	if !apply {
		return report, nil
	}
	for _, key := range report.Candidates {
		if err := s.storage.Delete(ctx, key); err != nil {
			slog.Warn("gagal menghapus foto yatim", "key", key, "error", err)
			continue
		}
		report.Deleted++
	}
	return report, nil
}

// RunOrphanCleanupLoop menjalankan CleanupOrphanImages berkala (sekali setelah firstDelay, lalu tiap every)
// sampai ctx dibatalkan. Hasil dan galatnya hanya dicatat di log; satu galat tidak menghentikan loop.
func (s *CMSService) RunOrphanCleanupLoop(ctx context.Context, firstDelay, every, minAge time.Duration) {
	timer := time.NewTimer(firstDelay)
	defer timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
		}
		report, err := s.CleanupOrphanImages(ctx, minAge, true, time.Now())
		switch {
		case err != nil && report != nil:
			slog.Warn("pembersihan foto yatim dibatalkan", "error", err, "dipindai", report.Scanned, "kandidat", len(report.Candidates))
		case err != nil:
			slog.Warn("pembersihan foto yatim gagal", "error", err)
		default:
			slog.Info("pembersihan foto yatim selesai", "dipindai", report.Scanned, "dirujuk", report.Referenced,
				"dilewati_baru", report.SkippedRecent, "dihapus", report.Deleted)
		}
		timer.Reset(every)
	}
}
