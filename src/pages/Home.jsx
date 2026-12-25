import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { calm, reveal } from '../lib/motion'
import { CATEGORIES } from '../lib/util'

const SLIDES = [
  { photo: 'linen', bg: '#d3cbc6', title: 'Linen yang adem untuk cuaca tropis', text: 'Pakaian dari serat alami, ringan dipakai seharian.', cta: 'Lihat fashion', to: 'fashion' },
  { photo: 'tas', bg: '#c9cbc6', title: 'Anyaman tangan untuk setiap hari', text: 'Tas dan topi dari serat tumbuhan.', cta: 'Lihat kerajinan', to: 'kerajinan' },
  { photo: 'rempah', bg: '#070310', dark: true, title: 'Cengkeh dari tanah rempah', text: 'Rempah Maluku dalam toples yang bisa dipakai ulang.', cta: 'Lihat rempah', to: 'rempah' },
]
const STEPS = [
  ['Pilih produk', 'Masukkan ke keranjang. Tidak perlu membuat akun.'],
  ['Isi alamat', 'Cukup nama, nomor WhatsApp, dan alamat kirim.'],
  ['Bayar dengan QRIS', 'Pindai kodenya, lalu unggah bukti bayar di toko.'],
  ['Pantau pesanan', 'Lihat status dan nomor resi dengan kode pesanan.'],
]

function Hero({ photo }) {
  const slides = photo ? [{ url: photo, bg: '#1c2a22', dark: true, cover: true, title: 'Dari alam Maluku, untuk dipakai setiap hari', text: 'Fashion, kerajinan, dan rempah ramah lingkungan.', cta: 'Belanja sekarang' }, ...SLIDES] : SLIDES
  const [at, setAt] = useState(0)
  const [play, setPlay] = useState(() => !calm())
  const drag = useRef(null)
  const box = useRef(null)
  const seen = useRef(true)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!play) return
    const id = setInterval(() => { if (!document.hidden && seen.current && !box.current.matches(':focus-within')) setAt((n) => (n + 1) % slides.length) }, 6000)
    return () => clearInterval(id)
  }, [play, at, slides.length])
  const step = (d) => setAt((n) => (n + d + slides.length) % slides.length)
  return (
    <section ref={box} className="hero" aria-roledescription="carousel" aria-label="Sorotan toko"
      onPointerDown={(e) => { drag.current = e.clientX }}
      onPointerUp={(e) => { const d = e.clientX - (drag.current ?? e.clientX); drag.current = null; if (Math.abs(d) > 45) step(d < 0 ? 1 : -1) }}>
      {slides.map((s, i) => {
        const Title = i ? 'h2' : 'h1'
        return (
          <div key={s.title} className={`slide${i === at ? ' on' : ''}${s.dark ? ' dark' : ''}${s.cover ? ' cover' : ''}`} style={{ '--bg': s.bg }} inert={i !== at}>
            <img src={s.url || `foto/${s.photo}.webp`} alt="" draggable="false" loading={i ? 'lazy' : 'eager'} fetchPriority={i ? 'auto' : 'high'} />
            <div className="slide-text"><Title>{s.title}</Title><p>{s.text}</p><a className="button" href={s.to ? `#/produk?kategori=${s.to}` : '#/produk'} draggable="false">{s.cta}</a></div>
          </div>
        )
      })}
      <div className={slides[at].dark ? 'hero-nav dark' : 'hero-nav'}>
        {slides.map((s, i) => <button key={s.title} className="bar" aria-label={`Sorotan ${i + 1}: ${s.title}`} aria-current={i === at ? 'true' : undefined} onClick={() => setAt(i)}><i key={`${at}-${play}`} className={play ? 'run' : ''} /></button>)}
        <button className="hero-play" onClick={() => setPlay(!play)} aria-label={play ? 'Hentikan pergantian gambar' : 'Jalankan pergantian gambar'}><Icon name={play ? 'pause' : 'play'} size={18} /></button>
      </div>
    </section>
  )
}

export default function Home() {
  const { products, settings } = useStore()
  const root = useRef(null)
  useEffect(() => reveal(root.current), [])
  const picks = products.filter((p) => p.featured).concat(products.filter((p) => !p.featured)).slice(0, 8)
  const cheap = products.filter((p) => p.price < 100000 && p.stock > 0).sort((a, b) => a.price - b.price).slice(0, 10)
  return (
    <div ref={root}>
      <Hero photo={settings.hero_image} />
      <div className="wrap home">
        {picks.length > 0 && (
          <section aria-labelledby="pilihan">
            <div className="heading"><h2 id="pilihan">Pilihan toko</h2><a className="link" href="#/produk">Lihat semua</a></div>
            <div className="grid">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          </section>
        )}
        <section aria-labelledby="kategori">
          <div className="heading"><h2 id="kategori">Kategori</h2></div>
          <nav className="shortcuts" aria-label="Belanja menurut kategori">
            {CATEGORIES.map((c) => <a key={c.id} href={`#/produk?kategori=${c.id}`}><span className="tile"><img src={`foto/${c.photo}.webp`} alt="" loading="lazy" /></span>{c.name}</a>)}
          </nav>
        </section>
        <a className="story" href="#/produk?kategori=daur-ulang">
          <img src="foto/kain.webp" alt="" loading="lazy" />
          <div><h2>Kain sisa yang dijahit lagi</h2><p>Potongan kain yang biasanya dibuang menjadi tas dan pouch yang kuat dipakai harian.</p><span className="button outline">Lihat daur ulang</span></div>
        </a>
        {cheap.length > 2 && (
          <section aria-labelledby="hemat">
            <div className="heading"><h2 id="hemat">Di bawah Rp100 ribu</h2></div>
            <div className="rail">{cheap.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          </section>
        )}
        <section className="how" aria-labelledby="cara">
          <h2 id="cara">Cara memesan</h2>
          <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </section>
      </div>
    </div>
  )
}
