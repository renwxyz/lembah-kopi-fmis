package main

// Pembuat foto ilustrasi untuk data contoh CMS. Hanya memakai pustaka standar Go,
// hasilnya selalu sama (seed tetap) dan tidak memakai gambar pihak ketiga,
// jadi tidak ada urusan lisensi. Semua gambar akan diganti foto asli lewat CMS.

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"math"
	"math/rand/v2"
	"strconv"
)

type rgba struct{ R, G, B, A uint8 }

// hex mengubah "#RRGGBB" menjadi warna.
func hex(s string) rgba {
	v, err := strconv.ParseUint(s[1:], 16, 32)
	if err != nil || len(s) != 7 {
		panic("warna tidak valid: " + s)
	}
	return rgba{uint8(v >> 16), uint8(v >> 8), uint8(v), 255}
}

func shade(c rgba, f float64) rgba {
	clamp := func(x float64) uint8 { return uint8(math.Max(0, math.Min(255, x))) }
	return rgba{clamp(float64(c.R) * f), clamp(float64(c.G) * f), clamp(float64(c.B) * f), c.A}
}

// canvas menggambar pada resolusi 2x lalu diperkecil agar tepinya halus.
// Semua koordinat memakai satuan piksel hasil akhir.
type canvas struct {
	img  *image.RGBA
	w, h int
	s    float64
	rng  *rand.Rand
}

const supersample = 2

func newCanvas(w, h int, seed uint64) *canvas {
	return &canvas{
		img: image.NewRGBA(image.Rect(0, 0, w*supersample, h*supersample)),
		w:   w, h: h, s: supersample,
		rng: rand.New(rand.NewPCG(seed, seed^0x9e3779b97f4a7c15)),
	}
}

func (c *canvas) jit(a float64) float64 { return (c.rng.Float64()*2 - 1) * a }

func (c *canvas) put(x, y int, col rgba) {
	b := c.img.Bounds()
	if x < b.Min.X || y < b.Min.Y || x >= b.Max.X || y >= b.Max.Y {
		return
	}
	if col.A == 255 {
		c.img.SetRGBA(x, y, color.RGBA(col))
		return
	}
	d := rgba(c.img.RGBAAt(x, y))
	a := uint32(col.A)
	mix := func(s, d uint8) uint8 { return uint8((uint32(s)*a + uint32(d)*(255-a)) / 255) }
	c.img.SetRGBA(x, y, color.RGBA{R: mix(col.R, d.R), G: mix(col.G, d.G), B: mix(col.B, d.B), A: 255})
}

// gradient mengisi seluruh kanvas dengan gradasi vertikal.
func (c *canvas) gradient(top, bottom rgba) {
	b := c.img.Bounds()
	for y := 0; y < b.Dy(); y++ {
		t := float64(y) / float64(b.Dy()-1)
		lerp := func(a, z uint8) uint8 { return uint8(float64(a) + (float64(z)-float64(a))*t) }
		col := rgba{lerp(top.R, bottom.R), lerp(top.G, bottom.G), lerp(top.B, bottom.B), 255}
		for x := 0; x < b.Dx(); x++ {
			c.img.SetRGBA(x, y, color.RGBA(col))
		}
	}
}

func (c *canvas) ellipse(cx, cy, rx, ry, ang float64, col rgba) {
	s := c.s
	cx, cy, rx, ry = cx*s, cy*s, rx*s, ry*s
	cos, sin := math.Cos(ang), math.Sin(ang)
	r := math.Max(rx, ry)
	for y := int(cy - r); y <= int(cy+r)+1; y++ {
		for x := int(cx - r); x <= int(cx+r)+1; x++ {
			dx, dy := float64(x)+0.5-cx, float64(y)+0.5-cy
			u := dx*cos + dy*sin
			v := -dx*sin + dy*cos
			if u*u/(rx*rx)+v*v/(ry*ry) <= 1 {
				c.put(x, y, col)
			}
		}
	}
}

func (c *canvas) circle(cx, cy, r float64, col rgba) { c.ellipse(cx, cy, r, r, 0, col) }

func (c *canvas) rect(x0, y0, x1, y1 float64, col rgba) {
	for y := int(y0 * c.s); y < int(y1*c.s); y++ {
		for x := int(x0 * c.s); x < int(x1*c.s); x++ {
			c.put(x, y, col)
		}
	}
}

// line menggambar garis tebal dengan deretan lingkaran.
func (c *canvas) line(x0, y0, x1, y1, width float64, col rgba) {
	dist := math.Hypot(x1-x0, y1-y0)
	steps := int(dist/(width/4)) + 1
	for i := 0; i <= steps; i++ {
		t := float64(i) / float64(steps)
		c.circle(x0+(x1-x0)*t, y0+(y1-y0)*t, width/2, col)
	}
}

// hill mengisi dari lengkung bukit (jumlah gelombang sinus) sampai dasar kanvas.
func (c *canvas) hill(base float64, waves [][3]float64, col rgba) {
	b := c.img.Bounds()
	for x := 0; x < b.Dx(); x++ {
		t := float64(x) / float64(b.Dx())
		y := base
		for _, w := range waves {
			y += w[1] * math.Sin(2*math.Pi*w[0]*t+w[2])
		}
		for yy := int(y * c.s); yy < b.Dy(); yy++ {
			c.put(x, yy, col)
		}
	}
}

// bean menggambar satu biji kopi dengan garis tengah melengkung.
func (c *canvas) bean(cx, cy, length, ang float64, col rgba) {
	rx, ry := length/2, length*0.36
	c.ellipse(cx+length*0.03, cy+length*0.05, rx, ry, ang, rgba{0, 0, 0, 40})
	c.ellipse(cx, cy, rx, ry, ang, col)
	cos, sin := math.Cos(ang), math.Sin(ang)
	at := func(u, v float64) (float64, float64) { return cx + u*cos - v*sin, cy + u*sin + v*cos }
	hx, hy := at(-rx*0.25, -ry*0.35)
	c.ellipse(hx, hy, rx*0.5, ry*0.3, ang, rgba{255, 255, 255, 34})
	dark := shade(col, 0.45)
	for t := -0.85; t <= 0.85; t += 0.04 {
		x, y := at(t*rx, ry*0.18*math.Sin(t*math.Pi*1.6))
		c.circle(x, y, ry*0.07, dark)
	}
}

// png memperkecil kanvas ke ukuran akhir lalu meng-encode PNG.
func (c *canvas) png() []byte {
	out := image.NewRGBA(image.Rect(0, 0, c.w, c.h))
	n := supersample * supersample
	for y := 0; y < c.h; y++ {
		for x := 0; x < c.w; x++ {
			var r, g, b int
			for dy := 0; dy < supersample; dy++ {
				for dx := 0; dx < supersample; dx++ {
					p := c.img.RGBAAt(x*supersample+dx, y*supersample+dy)
					r, g, b = r+int(p.R), g+int(p.G), b+int(p.B)
				}
			}
			out.SetRGBA(x, y, color.RGBA{R: uint8(r / n), G: uint8(g / n), B: uint8(b / n), A: 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, out); err != nil {
		panic(err)
	}
	return buf.Bytes()
}

var cherryRed = hex("#B3261E")

// sceneKebun: hamparan kebun kopi dengan bukit dan matahari. v memilih suasana cuaca.
func sceneKebun(w, h, v int, seed uint64) []byte {
	c := newCanvas(w, h, seed)
	hf, wf := float64(h), float64(w)
	skies := [][2]string{{"#9CC7E4", "#F6EBD2"}, {"#EFA567", "#FCE5B8"}, {"#C5D0D6", "#EEF1F2"}, {"#7FB6DD", "#DDEFF5"}}
	sky := skies[v%len(skies)]
	c.gradient(hex(sky[0]), hex(sky[1]))

	sx, sy := wf*(0.2+0.18*float64(v%4)), hf*0.22
	for i, a := range []uint8{28, 46, 74} {
		c.circle(sx, sy, hf*(0.17-0.04*float64(i)), rgba{255, 244, 214, a})
	}
	c.circle(sx, sy, hf*0.05, rgba{255, 250, 232, 255})

	ph := float64(v)
	c.hill(hf*0.50, [][3]float64{{1.2, hf * 0.05, 0.5 + ph}, {2.7, hf * 0.02, 1.1}}, hex("#6F8F85"))
	c.hill(hf*0.58, [][3]float64{{1.7, hf * 0.04, 2.0 + ph}, {3.9, hf * 0.015, 0.3}}, hex("#4F7A4B"))
	c.hill(hf*0.66, [][3]float64{{1.1, hf * 0.03, 4.0}, {2.3, hf * 0.012, 1.7}}, hex("#3E6B3A"))

	const rows = 6
	for r := 0; r < rows; r++ {
		t := float64(r) / float64(rows-1)
		y := hf * (0.72 + 0.28*t)
		size := hf * (0.035 + 0.10*t)
		n := int(wf/(size*1.5)) + 2
		for i := 0; i < n; i++ {
			x := (float64(i)+0.5*float64(r%2))*size*1.5 + c.jit(size*0.25)
			g := 0.7 + 0.3*c.rng.Float64()
			c.ellipse(x, y+size*0.25, size*0.95, size*0.7, 0, rgba{18, 52, 26, 255})
			c.ellipse(x, y, size*0.88, size*0.66, 0, rgba{uint8(40 * g), uint8(112 * g), uint8(48 * g), 255})
			c.ellipse(x-size*0.22, y-size*0.2, size*0.45, size*0.28, 0, rgba{150, 205, 120, 120})
			if c.rng.Float64() < 0.4 {
				for k := 0; k < 3; k++ {
					c.circle(x+c.jit(size*0.5), y+c.jit(size*0.3), size*0.07, cherryRed)
				}
			}
		}
	}
	return c.png()
}

// sceneCeri: dahan kopi dengan ceri merah dan hijau.
func sceneCeri(w, h int, seed uint64) []byte {
	c := newCanvas(w, h, seed)
	wf, hf := float64(w), float64(h)
	c.gradient(hex("#1F3A25"), hex("#3C6A3E"))

	for i := 0; i < 26; i++ {
		x, y := c.rng.Float64()*wf, c.rng.Float64()*hf
		ang := c.rng.Float64() * math.Pi
		g := 0.65 + 0.5*c.rng.Float64()
		l := hf * (0.16 + 0.1*c.rng.Float64())
		c.ellipse(x, y, l, l*0.36, ang, rgba{uint8(40 * g), uint8(120 * g), uint8(52 * g), 255})
		c.ellipse(x, y, l*0.92, l*0.04, ang, rgba{190, 225, 160, 110})
	}
	c.line(wf*0.05, hf*0.30, wf*0.95, hf*0.62, hf*0.035, hex("#4A3426"))

	for k := 0; k < 3; k++ {
		bx := wf * (0.22 + 0.28*float64(k))
		by := hf * (0.36 + 0.09*float64(k)) // posisi titik pada dahan
		for i := 0; i < 7; i++ {
			cx, cy := bx+c.jit(hf*0.11), by+hf*0.06+c.rng.Float64()*hf*0.2
			r := hf * (0.045 + 0.012*c.rng.Float64())
			col := cherryRed
			if c.rng.Float64() < 0.3 {
				col = hex("#D9A441") // ceri setengah matang ("pelangi")
			}
			c.line(bx, by, cx, cy-r, hf*0.006, hex("#35502F"))
			c.circle(cx, cy, r, shade(col, 0.8))
			c.circle(cx-r*0.1, cy-r*0.1, r*0.88, col)
			c.circle(cx-r*0.35, cy-r*0.4, r*0.22, rgba{255, 255, 255, 120})
		}
	}
	return c.png()
}

// sceneJemur: rak penjemuran biji kopi di bawah langit cerah.
func sceneJemur(w, h int, seed uint64) []byte {
	c := newCanvas(w, h, seed)
	wf, hf := float64(w), float64(h)
	c.gradient(hex("#A8D0E6"), hex("#F8EFD8"))
	c.hill(hf*0.34, [][3]float64{{1.4, hf * 0.04, 1.0}, {3.1, hf * 0.015, 2.2}}, hex("#6A8F74"))
	c.rect(0, hf*0.42, wf, hf, hex("#C9AE86"))

	for r := 0; r < 3; r++ {
		t := float64(r) / 2
		top := hf * (0.46 + 0.17*t)
		bh := hf * (0.10 + 0.07*t)
		inset := wf * (0.12 - 0.07*t)
		c.rect(inset, top, wf-inset, top+bh, hex("#6B4A32"))
		c.rect(inset+wf*0.006, top+bh*0.12, wf-inset-wf*0.006, top+bh*0.88, hex("#7A5538"))
		for i := 0; i < 700; i++ {
			x := inset + wf*0.01 + c.rng.Float64()*(wf-2*inset-wf*0.02)
			y := top + bh*0.15 + c.rng.Float64()*bh*0.7
			c.ellipse(x, y, hf*(0.005+0.004*t), hf*(0.0035+0.003*t), c.rng.Float64()*math.Pi, shade(hex("#8F6A47"), 0.7+0.6*c.rng.Float64()))
		}
		c.rect(inset, top+bh, wf-inset, top+bh+hf*0.012, hex("#4E3624"))
		for _, lx := range []float64{inset + wf*0.02, wf - inset - wf*0.03} {
			c.rect(lx, top+bh, lx+wf*0.012, top+bh+hf*(0.05+0.03*t), hex("#4E3624"))
		}
	}
	return c.png()
}

// sceneCangkir: secangkir kopi panas dengan uap dan biji di sekitarnya.
func sceneCangkir(w, h int, seed uint64) []byte {
	c := newCanvas(w, h, seed)
	wf, hf := float64(w), float64(h)
	bg := hex("#E9DCC5")
	c.gradient(hex("#F1E7D3"), hex("#D8C4A0"))
	cx, cy := wf*0.5, hf*0.62
	rw := hf * 0.26

	for i := 0; i < 9; i++ {
		c.bean(wf*(0.08+0.1*float64(i)), hf*(0.9+c.jit(0.04)), hf*0.07, c.rng.Float64()*math.Pi, shade(hex("#4A2C1C"), 0.8+0.4*c.rng.Float64()))
	}
	c.ellipse(cx, cy+rw*0.62, rw*1.55, rw*0.33, 0, rgba{0, 0, 0, 38})
	c.ellipse(cx, cy+rw*0.55, rw*1.5, rw*0.3, 0, hex("#FFFFFF"))
	c.ellipse(cx, cy+rw*0.5, rw*1.2, rw*0.22, 0, hex("#EDE6DA"))
	c.ellipse(cx+rw*1.02, cy-rw*0.05, rw*0.42, rw*0.34, 0, hex("#FFFFFF"))
	c.ellipse(cx+rw*1.02, cy-rw*0.05, rw*0.24, rw*0.2, 0, bg)
	c.rect(cx-rw, cy-rw*0.55, cx+rw, cy+rw*0.1, hex("#FFFFFF"))
	c.ellipse(cx, cy+rw*0.1, rw, rw*0.62, 0, hex("#FFFFFF"))
	c.ellipse(cx, cy-rw*0.55, rw, rw*0.22, 0, hex("#F4F0E8"))
	c.ellipse(cx, cy-rw*0.55, rw*0.88, rw*0.17, 0, hex("#4A2C1C"))
	c.ellipse(cx-rw*0.25, cy-rw*0.58, rw*0.4, rw*0.05, 0, rgba{255, 235, 200, 90})

	for k := 0; k < 3; k++ {
		x0 := cx + (float64(k)-1)*rw*0.42
		for t := 0.0; t < 1.0; t += 0.012 {
			x := x0 + math.Sin(t*5+float64(k))*rw*0.12
			y := cy - rw*0.8 - t*rw*1.1
			c.circle(x, y, rw*(0.035+0.04*t), rgba{255, 255, 255, uint8(70 * (1 - t))})
		}
	}
	return c.png()
}

// sceneBiji: tumpukan biji kopi di latar polos, dipakai untuk foto produk katalog.
func sceneBiji(size, v int, seed uint64) []byte {
	c := newCanvas(size, size, seed)
	f := float64(size)
	bgs := [][2]string{{"#EFE6D2", "#D9C6A3"}, {"#DCE5CF", "#B9C9A4"}, {"#F2DDC9", "#D9B796"}, {"#E2D9E6", "#C4B5CC"}}
	bg := bgs[v%len(bgs)]
	c.gradient(hex(bg[0]), hex(bg[1]))
	tones := []string{"#4A2C1C", "#5C3825", "#3B2216", "#6B4630"}
	for i := 0; i < 11; i++ {
		x := f * (0.5 + c.jit(0.26))
		y := f * (0.55 + c.jit(0.2))
		c.bean(x, y, f*(0.2+0.06*c.rng.Float64()), c.rng.Float64()*math.Pi, hex(tones[c.rng.IntN(len(tones))]))
	}
	return c.png()
}
