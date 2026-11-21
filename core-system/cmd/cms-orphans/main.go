// Perintah cms-orphans memindai foto di object storage yang tidak dirujuk konten CMS mana pun
// (foto yang diunggah tetapi tidak pernah disimpan, atau sisa lama). Bawaannya DRY-RUN: hanya
// melaporkan. Tambahkan -hapus untuk benar-benar menghapus kandidat yang lebih tua dari -umur-jam.
//
// Memakai konfigurasi yang sama dengan API (DATABASE_URL, JWT_SECRET, MINIO_*), mis. dari berkas .env:
//
//	go run ./cmd/cms-orphans            (lihat saja)
//	go run ./cmd/cms-orphans -hapus     (hapus yang yatim dan lebih tua dari 7 hari)
//
// Pembersihan dibatalkan otomatis bila hasilnya janggal (lihat service.CleanupOrphanImages).
package main

import (
	"context"
	"database/sql"
	"flag"
	"fmt"
	"log"
	"time"

	"lembah-kopi/core-system/internal/config"
	"lembah-kopi/core-system/internal/infrastructure/storage"
	"lembah-kopi/core-system/internal/repository/postgres"
	"lembah-kopi/core-system/internal/service"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func main() {
	apply := flag.Bool("hapus", false, "benar-benar menghapus (bawaan: hanya melaporkan)")
	ageHours := flag.Int("umur-jam", 7*24, "hanya foto yang lebih tua dari sekian jam yang dihapus")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}
	if cfg.MinIOEndpoint == "" {
		log.Fatal("MINIO_ENDPOINT belum diisi")
	}
	db, err := sql.Open("pgx", cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("buka database: %v", err)
	}
	defer db.Close()
	store, err := storage.NewMinIOStorage(storage.Config{
		Endpoint: cfg.MinIOEndpoint, AccessKey: cfg.MinIOAccessKey, SecretKey: cfg.MinIOSecretKey,
		Bucket: cfg.MinIOBucket, UseSSL: cfg.MinIOUseSSL, PublicURL: cfg.MinIOPublicURL,
	})
	if err != nil {
		log.Fatal(err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	svc := service.NewCMSService(postgres.NewCMSRepository(db), store, nil)
	report, err := svc.CleanupOrphanImages(ctx, time.Duration(*ageHours)*time.Hour, *apply, time.Now())
	if report != nil {
		fmt.Printf("Foto CMS di storage : %d\n", report.Scanned)
		fmt.Printf("Masih dirujuk       : %d\n", report.Referenced)
		fmt.Printf("Yatim tapi masih baru (dilewati, < %d jam): %d\n", *ageHours, report.SkippedRecent)
		fmt.Printf("Yatim dan cukup lama: %d\n", len(report.Candidates))
		for _, key := range report.Candidates {
			fmt.Println("  -", key)
		}
		if *apply {
			fmt.Printf("Terhapus            : %d\n", report.Deleted)
		} else if len(report.Candidates) > 0 {
			fmt.Println("\n(dry-run) Tidak ada yang dihapus. Jalankan dengan -hapus untuk menghapus daftar di atas.")
		}
	}
	if err != nil {
		log.Fatalf("\n%v", err)
	}
}
