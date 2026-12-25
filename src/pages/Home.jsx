import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import Search from '../components/Search'
import { calm, reveal } from '../lib/motion'
import { CATEGORIES, categoryName } from '../lib/util'

const PROMOS = [
  { photo: 'linen', bg: '#d3cbc6', title: 'Linen adem untuk cuaca tropis', cta: 'Lihat fashion', to: 'fashion' },
  { photo: 'tas', bg: '#c9cbc6', title: 'Anyaman tangan untuk harian', cta: 'Lihat kerajinan', to: 'kerajinan' },
  { photo: 'rempah', bg: '#0b0612', dark: true, title: 'Cengkeh dari tanah rempah', cta: 'Lihat rempah', to: 'rempah' },
]

function Promos({ photo }) {
  const list = photo ? [{ url: photo, bg: '#1c2a22', dark: true, cover: true, title: 'Dari alam Maluku untuk harian Anda', cta: 'Belanja sekarang' }, ...PROMOS] : PROMOS
  const ref = useRef(null)
  const hold = useRef(0)
  const [at, setAt] = useState(0)
  const move = (i) => { const el = ref.current; el.scrollTo({ left: el.children[i].offsetLeft - el.children[0].offsetLeft, behavior: calm() ? 'auto' : 'smooth' }) }
  // Bergeser sendiri, tetapi berhenti saat disentuh, ditunjuk, atau tidak terlihat.
  useEffect(() => {
    if (calm()) return
    const id = setInterval(() => {
      const el = ref.current
      if (document.hidden || Date.now() - hold.current < 7000 || el.matches(':hover, :focus-within') || el.getBoundingClientRect().bottom < 80) return
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
      move(end ? 0 : Math.min(at + 1, list.length - 1))
    }, 5000)
    return () => clearInterval(id)
  }, [at, list.length])
  return (
    <section aria-label="Sorotan toko">
      <div className="promos" ref={ref} onPointerDown={() => { hold.current = Date.now() }}
        onScroll={(e) => { const el = e.currentTarget; const step = el.children[1].offsetLeft - el.children[0].offsetLeft; setAt(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 ? list.length - 1 : Math.round(el.scrollLeft / step)) }}>
        {list.map((s) => (
          <a key={s.title} className={`promo${s.dark ? ' dark' : ''}${s.cover ? ' cover' : ''}`} style={{ '--bg': s.bg }} href={s.to ? `#/produk?kategori=${s.to}` : '#/produk'}>
            <img src={s.url || `foto/${s.photo}.webp`} alt="" />
            <div><h2>{s.title}</h2><span>{s.cta}</span></div>
          </a>
        ))}
      </div>
      <div className="dots">{list.map((s, i) => <button key={s.title} aria-label={`Sorotan ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => { hold.current = Date.now(); move(i) }} />)}</div>
    </section>
  )
}

export default function Home({ route }) {
  const { products, settings } = useStore()
  const [cat, setCat] = useState('')
  const root = useRef(null)
  const grid = useRef(null)
  useEffect(() => reveal(root.current), [])
  const chosen = cat ? products.filter((p) => p.category === cat) : products.filter((p) => p.featured).concat(products.filter((p) => !p.featured))
  const list = chosen.slice(0, 8)
  const cheap = products.filter((p) => p.price < 100000 && p.stock > 0).sort((a, b) => a.price - b.price).slice(0, 10)
  const pick = (id, e) => {
    setCat(id)
    e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })
    if (!calm()) requestAnimationFrame(() => [...grid.current.children].forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 40, easing: 'ease-out', fill: 'backwards' })))
  }
  return (
    <div className="wrap home" ref={root}>
      <div className="hello"><h1>Mau cari apa hari ini?</h1><p>Fashion, kerajinan, dan rempah ramah lingkungan dari Maluku.</p></div>
      <div className="home-search"><Search route={route} /><a className="filter-button" href="#/produk?filter=1" aria-label="Filter produk"><Icon name="filter" /></a></div>
      <Promos photo={settings.hero_image} />
      <section aria-labelledby="pilihan">
        <div className="cats" role="group" aria-label="Kategori">
          {[{ id: '', name: 'Semua', photo: 'kain' }, ...CATEGORIES].map((c) => (
            <button key={c.id} aria-pressed={cat === c.id} onClick={(e) => pick(c.id, e)}><img src={`foto/${c.photo}.webp`} alt="" /><span>{c.name}</span></button>
          ))}
        </div>
        <div className="heading"><h2 id="pilihan">{cat ? categoryName(cat) : 'Pilihan toko'}</h2><a className="link" href={cat ? `#/produk?kategori=${cat}` : '#/produk'}>Lihat semua</a></div>
        {list.length ? <div className="grid" ref={grid}>{list.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <p className="muted" ref={grid}>Belum ada produk di kategori ini.</p>}
      </section>
      {!cat && cheap.length > 2 && (
        <section aria-labelledby="hemat">
          <div className="heading"><h2 id="hemat">Di bawah Rp100 ribu</h2></div>
          <div className="rail">{cheap.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  )
}
