package main

import (
	"bytes"
	"fmt"
	"image"
	_ "image/png"
	"regexp"
	"strings"
	"testing"
	"unicode/utf8"
)

// Batas di bawah ini sama dengan validasi di internal/service/cms_service.go.
func TestDemoContentMatchesServerRules(t *testing.T) {
	if len(demoValues) != 3 {
		t.Fatalf("nilai komunitas harus tepat 3, dapat %d", len(demoValues))
	}
	for _, v := range demoValues {
		if utf8.RuneCountInString(v.Judul) > 60 || utf8.RuneCountInString(v.Deskripsi) > 200 {
			t.Errorf("nilai %q melebihi batas 60/200 karakter", v.Judul)
		}
	}
	if utf8.RuneCountInString(demoStory) > 5000 {
		t.Error("cerita komunitas melebihi 5000 karakter")
	}

	varieties := map[string]bool{"ARABIKA": true, "ROBUSTA": true, "LIBERIKA": true, "EXCELSA": true}
	processes := map[string]bool{"NATURAL": true, "HONEY": true, "FULL_WASHED": true, "SEMI_WASHED": true, "WET_HULLED": true}
	stocks := map[string]bool{"TERSEDIA": true, "TERBATAS": true, "HABIS": true}
	for _, p := range demoProducts {
		if !varieties[p.varietas] || !processes[p.proses] || !stocks[p.stok] || utf8.RuneCountInString(p.nama) > 120 {
			t.Errorf("produk %q tidak lolos validasi server", p.nama)
		}
	}

	youtube := regexp.MustCompile(`^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$`)
	for _, u := range demoVideos {
		if !youtube.MatchString(u) {
			t.Errorf("tautan video %q bukan format YouTube yang diterima", u)
		}
	}

	upcoming := 0
	for _, a := range demoAgenda {
		if utf8.RuneCountInString(a.judul) > 150 || utf8.RuneCountInString(a.keterangan) > 300 {
			t.Errorf("agenda %q melebihi batas karakter", a.judul)
		}
		if a.hariDariSekarang >= 0 {
			upcoming++
		}
	}
	if upcoming == 0 {
		t.Error("harus ada agenda mendatang agar seksi Agenda tampil di situs publik")
	}
}

func TestScenesProduceValidPNG(t *testing.T) {
	images := map[string][]byte{
		"kebun":   sceneKebun(120, 90, 0, 1),
		"ceri":    sceneCeri(120, 90, 2),
		"jemur":   sceneJemur(120, 90, 3),
		"cangkir": sceneCangkir(120, 90, 5),
		"biji":    sceneBiji(90, 1, 7),
	}
	for name, data := range images {
		cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || format != "png" {
			t.Errorf("%s: bukan PNG valid (%v)", name, err)
			continue
		}
		if cfg.Width == 0 || cfg.Height == 0 {
			t.Errorf("%s: ukuran gambar nol", name)
		}
	}
}

// Aturan artikel sama dengan internal/service/cms_article.go. Spek juga melarang angka, nama
// orang, dan tanggal kejadian karangan pada isi contoh, supaya tidak disangka laporan asli.
func TestDemoArticlesMatchServerRules(t *testing.T) {
	if len(demoArticles) != 4 {
		t.Fatalf("harus ada 4 artikel contoh, dapat %d", len(demoArticles))
	}
	digit := regexp.MustCompile(`\d`)
	published, drafts := 0, 0
	for _, a := range demoArticles {
		switch a.status {
		case "TERBIT":
			published++
		case "DRAF":
			drafts++
		default:
			t.Errorf("artikel %q berstatus %q, harus TERBIT atau DRAF", a.judul, a.status)
		}
		if utf8.RuneCountInString(a.judul) > 150 || utf8.RuneCountInString(a.ringkasan) > 300 || len(a.blok) > 60 {
			t.Errorf("artikel %q melebihi batas judul 150 / ringkasan 300 / 60 blok", a.judul)
		}

		texts := []string{a.judul, a.ringkasan}
		hasParagraph := false
		for i, b := range a.blok {
			switch b.tipe {
			case "paragraf":
				hasParagraph = true
				if strings.TrimSpace(b.teks) == "" || utf8.RuneCountInString(b.teks) > 5000 {
					t.Errorf("artikel %q blok ke-%d: paragraf kosong atau lebih dari 5000 karakter", a.judul, i+1)
				}
				texts = append(texts, b.teks)
			case "subjudul":
				if strings.TrimSpace(b.teks) == "" || utf8.RuneCountInString(b.teks) > 120 {
					t.Errorf("artikel %q blok ke-%d: subjudul kosong atau lebih dari 120 karakter", a.judul, i+1)
				}
				texts = append(texts, b.teks)
			case "gambar":
				if b.gambar == nil {
					t.Errorf("artikel %q blok ke-%d: blok gambar tanpa pembangkit gambar", a.judul, i+1)
				}
				if utf8.RuneCountInString(b.keterangan) > 200 {
					t.Errorf("artikel %q blok ke-%d: keterangan lebih dari 200 karakter", a.judul, i+1)
				}
				texts = append(texts, b.keterangan)
			default:
				t.Errorf("artikel %q blok ke-%d bertipe %q, tidak dikenal", a.judul, i+1, b.tipe)
			}
		}
		if a.status == "TERBIT" && (a.ringkasan == "" || a.header == nil || !hasParagraph) {
			t.Errorf("artikel terbit %q wajib punya ringkasan, gambar header, dan minimal satu paragraf", a.judul)
		}
		for _, text := range texts {
			if digit.MatchString(text) {
				t.Errorf("artikel %q memuat angka pada %q; isi contoh tidak boleh mengarang angka/tanggal", a.judul, text)
			}
		}
	}
	if published != 3 || drafts != 1 {
		t.Errorf("harus 3 artikel TERBIT dan 1 DRAF, dapat %d dan %d", published, drafts)
	}
}

func TestDemoArticleImagesProduceValidPNG(t *testing.T) {
	for _, a := range demoArticles {
		makers := map[string]func(w, h int) []byte{"header": a.header}
		for i, b := range a.blok {
			if b.tipe == "gambar" {
				makers[fmt.Sprintf("blok-%d", i+1)] = b.gambar
			}
		}
		for name, maker := range makers {
			if maker == nil {
				continue
			}
			cfg, format, err := image.DecodeConfig(bytes.NewReader(maker(120, 80)))
			if err != nil || format != "png" || cfg.Width != 120 || cfg.Height != 80 {
				t.Errorf("artikel %q (%s): bukan PNG 120x80 yang valid (format %q, %v)", a.judul, name, format, err)
			}
		}
	}
}
