package main

// Isi data contoh. Semuanya bersifat sementara dan akan diganti konten asli lewat CMS.

const demoStory = "Kelompok Tani Lembah Kopi menghimpun petani kopi Desa Glodogan yang merawat kebun di lereng desa. " +
	"Kami memetik ceri pada saat merah, mengolahnya dengan cara yang dijaga bersama, dan mencatat setiap lahan " +
	"supaya asal kopi bisa ditelusuri dari kebun sampai ke cangkir. " +
	"Hasil kebun kami tawarkan langsung kepada penikmat kopi tanpa perantara panjang, " +
	"agar petani mendapat harga yang adil dan pembeli tahu persis dari mana kopinya berasal."

var demoValues = []nilai{
	{Judul: "Petik Merah Optimal", Deskripsi: "Ceri dipetik saat matang sempurna supaya rasa manis dan aroma kopi keluar maksimal."},
	{Judul: "Pemberdayaan Warga", Deskripsi: "Petani saling bantu dan belajar bersama untuk memperkuat ekonomi desa."},
	{Judul: "Konservasi Lahan", Deskripsi: "Kebun dirawat agar tanah dan sumber air di lereng desa tetap terjaga."},
}

type demoProduct struct{ nama, varietas, proses, stok string }

// Satu produk untuk tiap status stok agar ketiga tampilan lencana terlihat.
var demoProducts = []demoProduct{
	{"Robusta Glodogan Natural", "ROBUSTA", "NATURAL", "TERSEDIA"},
	{"Robusta Glodogan Full Washed", "ROBUSTA", "FULL_WASHED", "TERSEDIA"},
	{"Arabika Glodogan Honey", "ARABIKA", "HONEY", "TERBATAS"},
	{"Liberika Glodogan Semi Washed", "LIBERIKA", "SEMI_WASHED", "HABIS"},
}

// Video sungguhan yang sudah dicek bisa di-embed (oEmbed YouTube, 21 Nov 2026).
var demoVideos = []string{
	"https://www.youtube.com/watch?v=Wi0gaPKkLSU", // Panen raya kopi petik merah, Temanggung
	"https://www.youtube.com/watch?v=mXxHoi0-W5Q", // Panen kopi petik merah dan perawatan, Lumajang
	"https://www.youtube.com/watch?v=lJ4HoRYcYBI", // Penjelasan proses pascapanen kopi
}

type demoAgendaItem struct {
	judul, keterangan string
	hariDariSekarang  int
}

var demoAgenda = []demoAgendaItem{
	{"Pelatihan Pascapanen untuk Anggota Kelompok Tani", "Praktik sortasi ceri, fermentasi, dan penjemuran bersama pendamping.", 7},
	{"Rapat Rutin Kelompok Tani Lembah Kopi", "Evaluasi hasil panen bulan berjalan dan pembagian jadwal petik.", 21},
	{"Kunjungan Kebun dan Cupping Bersama", "Tamu berkeliling kebun lalu mencicipi kopi hasil olahan anggota.", 45},
	{"Panen Bersama Awal Musim", "Agenda yang sudah lewat: otomatis tidak tampil di situs publik.", -10},
}

type galleryPhoto struct {
	keterangan string
	png        []byte
}

func demoGallery(w, h int) []galleryPhoto {
	return []galleryPhoto{
		{"Hamparan kebun kopi di pagi hari", sceneKebun(w, h, 0, 1)},
		{"Ceri merah siap dipetik", sceneCeri(w, h, 2)},
		{"Penjemuran biji kopi di rak", sceneJemur(w, h, 3)},
		{"Kebun kopi saat sore keemasan", sceneKebun(w, h, 1, 4)},
		{"Secangkir kopi dari kebun sendiri", sceneCangkir(w, h, 5)},
		{"Kebun diselimuti kabut tipis", sceneKebun(w, h, 2, 6)},
	}
}

// Artikel contoh. Teksnya sengaja umum: tanpa angka, nama orang, atau tanggal kejadian karangan,
// supaya tidak disangka laporan asli saat demo. Diganti artikel sungguhan lewat tab Artikel di dashboard.

// demoBlock adalah satu blok isi artikel contoh; gambar hanya diisi untuk blok bertipe "gambar".
type demoBlock struct {
	tipe, teks, keterangan string
	gambar                 func(w, h int) []byte
}

type demoArticle struct {
	judul, ringkasan, status string
	hariLalu                 int // tanggal terbit = hari ini (WIB) dikurangi sekian hari
	header                   func(w, h int) []byte
	blok                     []demoBlock
}

func paragraf(teks string) demoBlock { return demoBlock{tipe: "paragraf", teks: teks} }
func subjudul(teks string) demoBlock { return demoBlock{tipe: "subjudul", teks: teks} }
func gambarBlok(keterangan string, scene func(w, h int) []byte) demoBlock {
	return demoBlock{tipe: "gambar", keterangan: keterangan, gambar: scene}
}

var demoArticles = []demoArticle{
	{
		judul:     "Sortasi Ceri Merah Bersama Kelompok Tani",
		ringkasan: "Laporan kegiatan sortasi ceri merah yang baru selesai dikerjakan bersama anggota kelompok, dari pemilahan sampai penjemuran.",
		status:    "TERBIT",
		hariLalu:  3,
		header:    func(w, h int) []byte { return sceneCeri(w, h, 201) },
		blok: []demoBlock{
			paragraf("Kegiatan sortasi ceri merah bersama anggota kelompok tani sudah selesai berjalan. Para anggota berkumpul di balai kelompok sejak pagi, membawa hasil petikan masing-masing, lalu memilah ceri yang benar-benar matang dari yang masih hijau atau kekuningan.\n\nTujuannya sederhana: hanya ceri merah yang matang sempurna yang diolah. Dari sinilah rasa manis dan aroma kopi Glodogan bermula."),
			subjudul("Apa yang dikerjakan"),
			paragraf("Pekerjaan dibagi dalam beberapa kelompok kecil. Ada yang memilah dengan tangan, ada yang merendam ceri untuk membuang yang mengambang, dan ada yang mencatat hasil pilahan supaya asal setiap kantong bisa ditelusuri sampai ke lahan."),
			gambarBlok("Ceri merah yang sudah dipilah dan siap diolah", func(w, h int) []byte { return sceneCeri(w, h, 202) }),
			subjudul("Catatan dari kegiatan"),
			paragraf("Anggota sepakat bahwa sortasi yang teliti membuat biji lebih seragam saat dijemur. Beberapa anggota juga berbagi cara sederhana mengenali ceri yang terlalu matang agar tidak tercampur. Kegiatan berikutnya akan berfokus pada proses penjemuran."),
			gambarBlok("Hasil pilahan dibawa ke rak penjemuran", func(w, h int) []byte { return sceneJemur(w, h, 203) }),
		},
	},
	{
		judul:     "Menjaga Kopi Tetap Sehat di Musim Hujan",
		ringkasan: "Cerita dari kebun tentang bagaimana petani merawat tanaman kopi saat hujan turun hampir setiap hari.",
		status:    "TERBIT",
		hariLalu:  10,
		header:    func(w, h int) []byte { return sceneKebun(w, h, 1, 211) },
		blok: []demoBlock{
			paragraf("Hujan yang turun hampir setiap sore membuat kebun kopi di lereng desa tampak hijau dan segar. Tetapi bagi petani, musim ini juga berarti kerja ekstra. Lembap yang berlebihan mudah mengundang jamur dan hama jika kebun dibiarkan rimbun.\n\nPagi hari biasanya dipakai berkeliling kebun, memeriksa daun dan ranting, serta membersihkan saluran air agar tanah tidak tergenang."),
			subjudul("Yang dilakukan petani"),
			paragraf("Ranting yang terlalu rapat dipangkas supaya udara bisa masuk. Daun dan buah yang terserang dibuang dan dijauhkan dari tanaman. Naungan diatur agar kebun tidak terlalu gelap, sebab cahaya yang cukup membantu daun cepat kering setelah hujan."),
			gambarBlok("Kebun kopi yang dirawat di tengah musim hujan", func(w, h int) []byte { return sceneKebun(w, h, 2, 212) }),
			paragraf("Para petani saling bertukar kabar lewat obrolan di balai kelompok. Siapa yang menemukan tanda serangan lebih dulu memberi tahu yang lain, sehingga kebun tetangga ikut terlindungi."),
		},
	},
	{
		judul:     "Rencana Pelatihan Pascapanen untuk Anggota",
		ringkasan: "Kabar rencana pelatihan pascapanen yang akan segera diadakan untuk seluruh anggota kelompok.",
		status:    "TERBIT",
		hariLalu:  17,
		header:    func(w, h int) []byte { return sceneJemur(w, h, 221) },
		blok: []demoBlock{
			paragraf("Kelompok tani sedang menyiapkan pelatihan pascapanen untuk seluruh anggota. Pelatihan ini akan diadakan dalam waktu dekat, dan jadwal pastinya akan diumumkan lewat agenda di situs ini serta pesan kelompok.\n\nSemua anggota diundang, baik yang sudah lama bertani maupun yang baru mulai merawat kebun."),
			subjudul("Yang akan dipelajari"),
			paragraf("Peserta akan berlatih memilah ceri, mengatur fermentasi, menjemur biji secara merata, hingga menyimpan biji agar mutunya terjaga. Semuanya dilakukan langsung bersama pendamping, bukan sekadar mendengarkan penjelasan."),
			gambarBlok("Hasil akhir yang dituju: secangkir kopi dari kebun sendiri", func(w, h int) []byte { return sceneCangkir(w, h, 222) }),
			paragraf("Anggota yang ingin bertanya atau mengusulkan bahan pelatihan dapat menyampaikannya kepada pengurus kelompok."),
		},
	},
	{
		judul:     "Catatan Awal Persiapan Musim Panen",
		ringkasan: "Catatan sementara tentang persiapan menjelang musim panen.",
		status:    "DRAF",
		hariLalu:  0,
		header:    func(w, h int) []byte { return sceneKebun(w, h, 0, 231) },
		blok: []demoBlock{
			paragraf("Catatan ini masih berupa draf dan belum tampil di situs publik. Isinya akan dilengkapi sebelum diterbitkan."),
		},
	},
}
