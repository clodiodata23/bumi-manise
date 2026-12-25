import { useStore } from '../App'
import Art from '../components/Art'
import ProductCard from '../components/ProductCard'
import { CATEGORIES } from '../lib/util'

const MATERIALS = [
  ['Serat tumbuhan', 'Pandan dan serat alam dianyam menjadi tas, topi, dan alas sandal. Bahannya tumbuh kembali dan bisa terurai.', 'kerajinan', 'Lihat kerajinan'],
  ['Kain yang adem', 'Katun dan linen menyerap keringat, awet dicuci, dan nyaman untuk cuaca panas.', 'fashion', 'Lihat fashion'],
  ['Kain sisa', 'Potongan kain yang biasanya dibuang dijahit lagi menjadi tas dan dompet.', 'daur-ulang', 'Lihat daur ulang'],
]
const STEPS = [
  ['Pilih produk', 'Masukkan ke keranjang. Tidak perlu membuat akun.'],
  ['Isi alamat', 'Cukup nama, nomor WhatsApp, dan alamat kirim.'],
  ['Konfirmasi dan bayar', 'Penjual mengabari ongkos kirim dan cara bayar lewat WhatsApp.'],
  ['Terima barang', 'Pantau statusnya kapan saja dengan kode pesanan.'],
]

export default function Home() {
  const { products } = useStore()
  const picks = products.filter((p) => p.featured).concat(products.filter((p) => !p.featured)).slice(0, 8)
  return (
    <>
      <section className="hero">
        <div className="wrap hero-row">
          <div className="hero-text">
            <h1>Baju dan barang yang baik untuk bumi</h1>
            <p>Fashion, kerajinan, dan rempah dari bahan alami serta daur ulang. Dari Maluku, dikirim ke rumah Anda.</p>
            <a className="button gold" href="#/produk">Belanja sekarang</a>
          </div>
          <div className="scene" aria-hidden="true">
            <svg className="sun" viewBox="0 0 520 420"><path d="M20 190C110 10 380-40 500 300 400 60 170 50 20 190Z" fill="#e7a62d" /></svg>
            <Art type="shirt" tone="krem" className="s-shirt" />
            <Art type="hat" tone="cengkeh" className="s-hat" />
            <Art type="basket" tone="emas" className="s-basket" />
          </div>
        </div>
        <svg className="waves" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 80C240-10 430 10 720 66s480 50 720-30v134H0Z" fill="#117e86" />
          <path d="M0 122C240 32 430 52 720 108s480 50 720-30v22c-240 80-430 86-720 30S240 54 0 144Z" fill="#09482a" />
          <path d="M0 158C240 86 430 92 720 136s480 36 720-26v60H0Z" fill="#fff" />
        </svg>
      </section>

      <section className="wrap section" aria-labelledby="kategori">
        <h2 id="kategori">Belanja menurut kategori</h2>
        <div className="cats">
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#/produk?kategori=${c.id}`} className={`cat cat-${c.id}`}>
              <span>{c.name}</span><Art type={c.art} tone={c.id === 'fashion' ? 'emas' : c.id === 'daur-ulang' ? 'cengkeh' : c.id === 'kerajinan' ? 'laut' : c.id === 'rempah' ? 'cengkeh' : 'daun'} />
            </a>
          ))}
        </div>
      </section>

      {picks.length > 0 && (
        <section className="wrap section" aria-labelledby="pilihan">
          <div className="heading"><h2 id="pilihan">Pilihan toko</h2><a className="link" href="#/produk">Lihat semua</a></div>
          <div className="grid">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}

      <section className="weave" aria-labelledby="bahan">
        <div className="wrap materials">
          <h2 id="bahan">Kami mulai dari bahannya</h2>
          <dl>
            {MATERIALS.map(([t, d, id, cta]) => (
              <div key={id}><dt>{t}</dt><dd>{d}<a className="link" href={`#/produk?kategori=${id}`}>{cta}</a></dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="cara">
        <h2 id="cara">Cara memesan</h2>
        <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
      </section>
    </>
  )
}
