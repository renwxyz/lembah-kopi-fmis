// Perintah seed-cms-demo mengisi seluruh tab CMS dengan data contoh (profil, katalog kopi,
// media YouTube, agenda, galeri foto, artikel) supaya situs publik tidak kosong saat didemokan.
//
// Data dibuat lewat API resmi (login admin), jadi semua validasi server tetap berlaku.
// ID yang dibuat dicatat di file status, sehingga "-hapus" membersihkan data contoh saja
// dan mengembalikan teks profil seperti semula, tanpa menyentuh data asli.
//
//	go run ./cmd/seed-cms-demo -password "<kata sandi superadmin>"
//	go run ./cmd/seed-cms-demo -password "<kata sandi superadmin>" -hapus
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"os"
	"time"
)

type nilai struct {
	Judul     string `json:"judul"`
	Deskripsi string `json:"deskripsi"`
}

// settings memuat tepat field yang diterima PUT /cms/pengaturan.
type settings struct {
	HeroJudul     string  `json:"hero_judul"`
	HeroSlogan    string  `json:"hero_slogan"`
	HeroFotoKey   string  `json:"hero_foto_key"`
	NomorWhatsApp string  `json:"nomor_whatsapp"`
	AboutCerita   string  `json:"about_cerita"`
	AboutNilai    []nilai `json:"about_nilai"`
	Alamat        string  `json:"alamat"`
	InstagramURL  string  `json:"instagram_url"`
	YoutubeURL    string  `json:"youtube_url"`
	FacebookURL   string  `json:"facebook_url"`
	TiktokURL     string  `json:"tiktok_url"`
}

// state mencatat apa saja yang dibuat oleh perintah ini.
type state struct {
	Produk            []string  `json:"produk"`
	Media             []string  `json:"media"`
	Agenda            []string  `json:"agenda"`
	Galeri            []string  `json:"galeri"`
	Artikel           []string  `json:"artikel"`
	PengaturanSebelum *settings `json:"pengaturan_sebelum,omitempty"`
}

func (s *state) empty() bool {
	return len(s.Produk)+len(s.Media)+len(s.Agenda)+len(s.Galeri)+len(s.Artikel) == 0 && s.PengaturanSebelum == nil
}

type client struct {
	base  string
	token string
	http  *http.Client
}

type apiError struct {
	status int
	body   string
}

func (e *apiError) Error() string { return fmt.Sprintf("status %d: %s", e.status, e.body) }

func (c *client) send(method, path string, body io.Reader, contentType string, out any) error {
	req, err := http.NewRequest(method, c.base+path, body)
	if err != nil {
		return err
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("tidak bisa menghubungi API di %s (apakah Docker sudah menyala?): %w", c.base, err)
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return &apiError{status: resp.StatusCode, body: string(data)}
	}
	if out == nil {
		return nil
	}
	var envelope struct {
		Data json.RawMessage `json:"data"`
	}
	if err := json.Unmarshal(data, &envelope); err != nil {
		return fmt.Errorf("balasan API tidak terbaca: %w", err)
	}
	return json.Unmarshal(envelope.Data, out)
}

func (c *client) do(method, path string, in, out any) error {
	var body io.Reader
	contentType := ""
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body, contentType = bytes.NewReader(raw), "application/json"
	}
	return c.send(method, path, body, contentType, out)
}

// upload mengirim PNG ke folder (hero/produk/galeri) dan mengembalikan kunci file-nya.
func (c *client) upload(folder string, png []byte) (string, error) {
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	if err := form.WriteField("folder", folder); err != nil {
		return "", err
	}
	header := textproto.MIMEHeader{}
	header.Set("Content-Disposition", `form-data; name="file"; filename="contoh.png"`)
	header.Set("Content-Type", "image/png")
	part, err := form.CreatePart(header)
	if err != nil {
		return "", err
	}
	if _, err := part.Write(png); err != nil {
		return "", err
	}
	if err := form.Close(); err != nil {
		return "", err
	}
	var uploaded struct {
		Key string `json:"key"`
	}
	if err := c.send(http.MethodPost, "/cms/upload", &buf, form.FormDataContentType(), &uploaded); err != nil {
		return "", fmt.Errorf("unggah foto ke folder %s: %w", folder, err)
	}
	return uploaded.Key, nil
}

func (c *client) login(username, password string) error {
	var res struct {
		AccessToken string `json:"access_token"`
	}
	err := c.do(http.MethodPost, "/auth/login", map[string]string{
		"username_or_email": username, "password": password,
	}, &res)
	if err != nil {
		return fmt.Errorf("login gagal (cek username dan kata sandi): %w", err)
	}
	c.token = res.AccessToken
	return nil
}

func (c *client) count(path string) (int, error) {
	var items []json.RawMessage
	if err := c.do(http.MethodGet, path, nil, &items); err != nil {
		return 0, err
	}
	return len(items), nil
}

// create mengirim satu item baru dan mengembalikan ID-nya.
func (c *client) create(path, idField string, payload any) (string, error) {
	var created map[string]any
	if err := c.do(http.MethodPost, path, payload, &created); err != nil {
		return "", err
	}
	id, _ := created[idField].(string)
	if id == "" {
		return "", fmt.Errorf("balasan %s tidak memuat %s", path, idField)
	}
	return id, nil
}

func loadState(path string) (*state, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return &state{}, nil
	}
	if err != nil {
		return nil, err
	}
	var s state
	if err := json.Unmarshal(raw, &s); err != nil {
		return nil, fmt.Errorf("file status %s rusak: %w", path, err)
	}
	return &s, nil
}

func saveState(path string, s *state) error {
	raw, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, raw, 0o644)
}

func main() {
	var (
		apiBase  = flag.String("api", "http://localhost:8080/api/v1", "alamat API")
		username = flag.String("username", "superadmin", "akun admin (harus SUPER_ADMIN agar bisa menghapus)")
		password = flag.String("password", "", "kata sandi akun (atau env ADMIN_PASSWORD)")
		remove   = flag.Bool("hapus", false, "hapus data contoh yang pernah dibuat perintah ini")
		stateArg = flag.String("status", "seed-cms-demo.status.json", "file pencatat ID data contoh")
	)
	flag.Parse()

	pass := *password
	if pass == "" {
		pass = os.Getenv("ADMIN_PASSWORD")
	}
	if pass == "" {
		log.Fatal("Kata sandi wajib diisi: -password \"...\" atau env ADMIN_PASSWORD")
	}

	api := &client{base: *apiBase, http: &http.Client{Timeout: 90 * time.Second}}
	if err := api.login(*username, pass); err != nil {
		log.Fatal(err)
	}

	st, err := loadState(*stateArg)
	if err != nil {
		log.Fatal(err)
	}

	if *remove {
		if err := cleanup(api, st, *stateArg); err != nil {
			log.Fatal(err)
		}
		return
	}
	// Tiap bagian melewati dirinya sendiri bila datanya sudah ada, jadi seed ulang aman:
	// hanya bagian yang masih kosong (mis. Artikel) yang diisi.
	if err := seed(api, st, *stateArg); err != nil {
		log.Fatalf("%v\nData yang sempat terbuat tercatat di %s dan bisa dibersihkan dengan -hapus.", err, *stateArg)
	}
}

func seed(api *client, st *state, statePath string) error {
	save := func() error { return saveState(statePath, st) }

	// ---- Profil & hero: hanya diisi bila cerita komunitas masih kosong ----
	var current settings
	if err := api.do(http.MethodGet, "/cms/pengaturan", nil, &current); err != nil {
		return err
	}
	if current.AboutCerita != "" {
		fmt.Println("Profil: sudah berisi, dilewati.")
	} else {
		before := current
		st.PengaturanSebelum = &before
		if err := save(); err != nil {
			return err
		}
		next := current
		next.AboutCerita = demoStory
		next.AboutNilai = demoValues
		next.NomorWhatsApp = "62800000000" // nomor contoh, bukan nomor asli
		next.InstagramURL = "https://www.instagram.com/"
		next.YoutubeURL = "https://www.youtube.com/"
		next.FacebookURL = "https://www.facebook.com/"
		next.TiktokURL = "https://www.tiktok.com/"
		if err := api.do(http.MethodPut, "/cms/pengaturan", next, nil); err != nil {
			return fmt.Errorf("isi profil: %w", err)
		}
		fmt.Println("Profil: cerita, 3 nilai komunitas, WhatsApp, dan tautan sosial terisi.")
	}

	// ---- Katalog kopi ----
	if n, err := api.count("/cms/produk"); err != nil {
		return err
	} else if n > 0 {
		fmt.Printf("Katalog kopi: sudah ada %d produk, dilewati.\n", n)
	} else {
		for i, p := range demoProducts {
			key, err := api.upload("produk", sceneBiji(700, i, uint64(100+i)))
			if err != nil {
				return err
			}
			id, err := api.create("/cms/produk", "id_produk", map[string]string{
				"nama": p.nama, "varietas": p.varietas, "proses": p.proses,
				"foto_key": key, "status_ketersediaan": p.stok,
			})
			if err != nil {
				return fmt.Errorf("buat produk %q: %w", p.nama, err)
			}
			st.Produk = append(st.Produk, id)
			if err := save(); err != nil {
				return err
			}
		}
		fmt.Printf("Katalog kopi: %d produk dibuat.\n", len(demoProducts))
	}

	// ---- Media YouTube ----
	if n, err := api.count("/cms/media"); err != nil {
		return err
	} else if n > 0 {
		fmt.Printf("Media: sudah ada %d tautan, dilewati.\n", n)
	} else {
		for _, url := range demoVideos {
			id, err := api.create("/cms/media", "id_media", map[string]any{"url": url, "tampil": true})
			if err != nil {
				return fmt.Errorf("buat media %q: %w", url, err)
			}
			st.Media = append(st.Media, id)
			if err := save(); err != nil {
				return err
			}
		}
		fmt.Printf("Media: %d video YouTube dibuat.\n", len(demoVideos))
	}

	// ---- Agenda (tanggal dihitung dari hari ini, zona WIB) ----
	if n, err := api.count("/cms/agenda"); err != nil {
		return err
	} else if n > 0 {
		fmt.Printf("Agenda: sudah ada %d agenda, dilewati.\n", n)
	} else {
		today := time.Now().In(time.FixedZone("WIB", 7*3600))
		for _, a := range demoAgenda {
			id, err := api.create("/cms/agenda", "id_agenda", map[string]string{
				"judul": a.judul, "keterangan": a.keterangan,
				"tanggal": today.AddDate(0, 0, a.hariDariSekarang).Format("2006-01-02"),
			})
			if err != nil {
				return fmt.Errorf("buat agenda %q: %w", a.judul, err)
			}
			st.Agenda = append(st.Agenda, id)
			if err := save(); err != nil {
				return err
			}
		}
		fmt.Printf("Agenda: %d agenda dibuat (satu sudah lewat, sengaja tidak tampil di situs publik).\n", len(demoAgenda))
	}

	// ---- Galeri foto ----
	if n, err := api.count("/cms/galeri"); err != nil {
		return err
	} else if n > 0 {
		fmt.Printf("Galeri: sudah ada %d foto, dilewati.\n", n)
	} else {
		for i, g := range demoGallery(960, 720) {
			key, err := api.upload("galeri", g.png)
			if err != nil {
				return err
			}
			id, err := api.create("/cms/galeri", "id_foto", map[string]any{
				"foto_key": key, "keterangan": g.keterangan, "urutan": i + 1,
			})
			if err != nil {
				return fmt.Errorf("buat foto galeri %q: %w", g.keterangan, err)
			}
			st.Galeri = append(st.Galeri, id)
			if err := save(); err != nil {
				return err
			}
		}
		fmt.Printf("Galeri: %d foto ilustrasi dibuat.\n", len(st.Galeri))
	}

	// ---- Artikel (tanggal terbit dihitung dari hari ini, zona WIB) ----
	if n, err := api.count("/cms/artikel"); err != nil {
		return err
	} else if n > 0 {
		fmt.Printf("Artikel: sudah ada %d artikel, dilewati.\n", n)
	} else {
		today := time.Now().In(time.FixedZone("WIB", 7*3600))
		for _, a := range demoArticles {
			headerKey, err := api.upload("artikel", a.header(1280, 720))
			if err != nil {
				return err
			}
			isi := make([]map[string]string, 0, len(a.blok))
			for _, b := range a.blok {
				if b.tipe == "gambar" {
					key, err := api.upload("artikel", b.gambar(960, 640))
					if err != nil {
						return err
					}
					isi = append(isi, map[string]string{"tipe": "gambar", "foto_key": key, "keterangan": b.keterangan})
					continue
				}
				isi = append(isi, map[string]string{"tipe": b.tipe, "teks": b.teks})
			}
			id, err := api.create("/cms/artikel", "id_artikel", map[string]any{
				"judul": a.judul, "ringkasan": a.ringkasan, "header_foto_key": headerKey,
				"isi": isi, "status": a.status,
				"tanggal_terbit": today.AddDate(0, 0, -a.hariLalu).Format("2006-01-02"),
			})
			if err != nil {
				return fmt.Errorf("buat artikel %q: %w", a.judul, err)
			}
			st.Artikel = append(st.Artikel, id)
			if err := save(); err != nil {
				return err
			}
		}
		fmt.Printf("Artikel: %d artikel dibuat (satu masih draf, sengaja tidak tampil di situs publik).\n", len(demoArticles))
	}

	fmt.Println("\nSelesai. Situs publik menampilkan data baru begitu halamannya dibuka ulang.")
	fmt.Println("Untuk membersihkan data contoh: jalankan lagi dengan -hapus.")
	return nil
}

func cleanup(api *client, st *state, statePath string) error {
	if st.empty() {
		fmt.Println("Tidak ada data contoh yang tercatat. Tidak ada yang dihapus.")
		return nil
	}
	remove := func(path string, ids []string) {
		for _, id := range ids {
			err := api.do(http.MethodDelete, path+"/"+id, nil, nil)
			var ae *apiError
			switch {
			case err == nil:
			case errors.As(err, &ae) && ae.status == http.StatusNotFound:
			default:
				log.Printf("Gagal menghapus %s/%s: %v", path, id, err)
			}
		}
	}
	remove("/cms/produk", st.Produk)
	remove("/cms/media", st.Media)
	remove("/cms/agenda", st.Agenda)
	remove("/cms/galeri", st.Galeri)
	remove("/cms/artikel", st.Artikel)

	if st.PengaturanSebelum != nil {
		// Hanya field yang diisi alat ini yang dikembalikan; hasil edit lain
		// (judul, alamat, foto hero) sesudah seeding tetap dipertahankan.
		var current settings
		if err := api.do(http.MethodGet, "/cms/pengaturan", nil, &current); err != nil {
			return fmt.Errorf("baca profil saat ini: %w", err)
		}
		prev := st.PengaturanSebelum
		current.AboutCerita, current.AboutNilai, current.NomorWhatsApp = prev.AboutCerita, prev.AboutNilai, prev.NomorWhatsApp
		current.InstagramURL, current.YoutubeURL = prev.InstagramURL, prev.YoutubeURL
		current.FacebookURL, current.TiktokURL = prev.FacebookURL, prev.TiktokURL
		if err := api.do(http.MethodPut, "/cms/pengaturan", current, nil); err != nil {
			return fmt.Errorf("kembalikan profil ke semula: %w", err)
		}
	}
	if err := os.Remove(statePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	fmt.Printf("Data contoh dihapus: %d produk, %d media, %d agenda, %d foto galeri, %d artikel.\n",
		len(st.Produk), len(st.Media), len(st.Agenda), len(st.Galeri), len(st.Artikel))
	if st.PengaturanSebelum != nil {
		fmt.Println("Teks profil dikembalikan seperti sebelum data contoh dibuat.")
	}
	return nil
}
