import { useRef, useState } from 'react'
import { useStore } from '../App'
import Art from '../components/Art'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { CATEGORIES } from '../lib/util'

const TILE = { fashion: ['shirt', 'laut'], 'daur-ulang': ['tote', 'cengkeh'], kerajinan: ['basket', 'emas'], alami: ['soap', 'daun'], rempah: ['jar', 'cengkeh'] }
const STEPS = [
  ['bag', 'Pilih produk', 'Masukkan ke keranjang. Tidak perlu membuat akun.'],
  ['pin', 'Isi alamat', 'Cukup nama, nomor WhatsApp, dan alamat kirim.'],
  ['chat', 'Konfirmasi dan bayar', 'Penjual mengabari ongkos kirim dan cara bayar lewat WhatsApp.'],
  ['truck', 'Terima barang', 'Pantau statusnya dengan kode pesanan.'],
]

function Banners() {
  const ref = useRef(null)
  const [at, setAt] = useState(0)
  const move = (i) => ref.current.scrollTo({ left: ref.current.children[i].offsetLeft - ref.current.children[0].offsetLeft, behavior: 'smooth' })
  return (
    <div className="banner-box">
      <div className="banners" ref={ref} onScroll={(e) => setAt(Math.round(e.target.scrollLeft / (e.target.children[0].offsetWidth + 10)))}>
        <a className="banner banner-main" href="#/produk">
          <div><h1>Baju dan barang yang baik untuk bumi</h1><p>Bahan alami dan daur ulang, dari Maluku.</p><span className="button gold">Belanja sekarang</span></div>
          <div className="scene" aria-hidden="true">
            <svg className="sun" viewBox="0 0 520 420"><path d="M20 190C110 10 380-40 500 300 400 60 170 50 20 190Z" fill="#e7a62d" /></svg>
            <Art type="shirt" tone="krem" className="s-shirt" /><Art type="hat" tone="cengkeh" className="s-hat" /><Art type="basket" tone="emas" className="s-basket" />
          </div>
          <svg className="waves" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60C240-10 430 6 720 50s480 40 720-24v94H0Z" fill="#117e86" /><path d="M0 100C240 30 430 46 720 90s480 40 720-24v54H0Z" fill="#0c5a37" /></svg>
        </a>
        <a className="banner banner-craft" href="#/produk?kategori=kerajinan"><div><h2>Anyaman pandan untuk harian</h2><span>Lihat kerajinan</span></div><Art type="basket" tone="laut" /></a>
        <a className="banner banner-spice" href="#/produk?kategori=rempah"><div><h2>Rempah dari tanah Maluku</h2><span>Lihat rempah</span></div><Art type="jar" tone="cengkeh" /></a>
      </div>
      <div className="dots">{[0, 1, 2].map((i) => <button key={i} aria-label={`Spanduk ${i + 1}`} aria-current={at === i ? 'true' : undefined} onClick={() => move(i)} />)}</div>
    </div>
  )
}

export default function Home() {
  const { products } = useStore()
  const picks = products.filter((p) => p.featured).concat(products.filter((p) => !p.featured)).slice(0, 15)
  const cheap = products.filter((p) => p.price < 100000 && p.stock > 0).sort((a, b) => a.price - b.price).slice(0, 10)
  return (
    <div className="wrap home">
      <Banners />
      <nav className="shortcuts" aria-label="Belanja menurut kategori">
        {CATEGORIES.map((c) => (
          <a key={c.id} href={`#/produk?kategori=${c.id}`}><span className={`tile tile-${c.id}`}><Art type={TILE[c.id][0]} tone={TILE[c.id][1]} /></span>{c.name}</a>
        ))}
      </nav>
      {cheap.length > 2 && (
        <section className="panel" aria-labelledby="hemat">
          <div className="heading"><h2 id="hemat">Di bawah Rp100 ribu</h2></div>
          <div className="rail">{cheap.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
      {picks.length > 0 && (
        <section aria-labelledby="pilihan">
          <div className="heading"><h2 id="pilihan">Pilihan toko</h2><a className="link" href="#/produk">Lihat semua</a></div>
          <div className="grid">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
      <section className="panel" aria-labelledby="cara">
        <h2 id="cara">Cara memesan</h2>
        <ol className="steps">{STEPS.map(([i, t, d]) => <li key={t}><span><Icon name={i} size={24} /></span><div><h3>{t}</h3><p>{d}</p></div></li>)}</ol>
      </section>
    </div>
  )
}
