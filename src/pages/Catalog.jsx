import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { matches } from '../components/Search'
import { reveal } from '../lib/motion'
import { CATEGORIES, categoryName, go } from '../lib/util'

const SORT = { pilihan: ['Pilihan toko', () => 0], murah: ['Harga terendah', (a, b) => a.price - b.price], mahal: ['Harga tertinggi', (a, b) => b.price - a.price] }
const PRICE = { semua: ['Semua harga', () => true], a: ['Di bawah Rp50 ribu', (p) => p.price < 50000], b: ['Rp50 ribu sampai Rp150 ribu', (p) => p.price >= 50000 && p.price <= 150000], c: ['Di atas Rp150 ribu', (p) => p.price > 150000] }
const START = { sort: 'pilihan', price: 'semua', ready: false }

function Filter({ value, onChange, onClose, total }) {
  const ref = useRef(null)
  useEffect(() => { if (!ref.current.open) ref.current.showModal() }, [])
  const group = (key, options, legend) => (
    <fieldset className="options"><legend>{legend}</legend>
      {Object.entries(options).map(([k, [n]]) => <label key={k}><input type="radio" name={key} checked={value[key] === k} onChange={() => onChange({ ...value, [key]: k })} /><span>{n}</span></label>)}
    </fieldset>
  )
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label="Filter produk">
      <div className="sheet-body">
        <div className="heading"><h2>Filter</h2><button className="link" onClick={() => onChange(START)}>Atur ulang</button></div>
        {group('sort', SORT, 'Urutkan')}
        {group('price', PRICE, 'Harga')}
        <label className="toggle">Hanya yang ada stok<span className="switch"><input type="checkbox" role="switch" checked={value.ready} onChange={(e) => onChange({ ...value, ready: e.target.checked })} /><span /></span></label>
        <button className="button wide" onClick={onClose}>Tampilkan {total} produk</button>
      </div>
    </dialog>
  )
}

export default function Catalog({ query }) {
  const { products } = useStore()
  const [filter, setFilter] = useState(START)
  const [open, setOpen] = useState(() => !!query.get('filter'))
  const cat = query.get('kategori')
  const q = (query.get('cari') || '').trim()
  const root = useRef(null)
  useEffect(() => reveal(root.current), [cat, q])
  const list = matches(products, q).filter((p) => !cat || p.category === cat).filter(PRICE[filter.price][1]).filter((p) => !filter.ready || p.stock > 0).sort(SORT[filter.sort][1])
  const active = (filter.sort !== START.sort) + (filter.price !== START.price) + filter.ready
  const title = q ? `Hasil untuk “${q}”` : cat ? categoryName(cat) : 'Semua produk'
  return (
    <div className="wrap section" ref={root}>
      <div className="heading"><div><h1>{title}</h1><p className="muted">{list.length} produk</p></div>
        <button className="button outline small" onClick={() => setOpen(true)}><Icon name="filter" size={18} />Filter{active > 0 && ` (${active})`}</button></div>
      <nav className="chips" aria-label="Kategori">
        <a href="#/produk" aria-current={!cat && !q ? 'true' : undefined}>Semua</a>
        {CATEGORIES.map((c) => <a key={c.id} href={`#/produk?kategori=${c.id}`} aria-current={cat === c.id ? 'true' : undefined}>{c.name}</a>)}
      </nav>
      {list.length ? <div className="grid">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div> : (
        <div className="empty"><Icon name="search" size={48} /><p>{q ? 'Tidak ada produk yang cocok. Coba kata lain, misalnya “tas” atau “katun”.' : 'Tidak ada produk dengan pilihan ini.'}</p>
          <button className="button" onClick={() => { setFilter(START); go('/produk') }}>Lihat semua produk</button></div>
      )}
      {open && <Filter value={filter} onChange={setFilter} onClose={() => setOpen(false)} total={list.length} />}
    </div>
  )
}

export function Favorites() {
  const { products, favorites } = useStore()
  const list = products.filter((p) => favorites.includes(p.id))
  return (
    <div className="wrap section">
      <h1>Favorit</h1>
      {list.length ? <div className="grid">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        : <div className="empty"><Icon name="heart" size={48} /><p>Ketuk tanda hati di produk untuk menyimpannya di sini.</p><a className="button" href="#/produk">Lihat produk</a></div>}
    </div>
  )
}
