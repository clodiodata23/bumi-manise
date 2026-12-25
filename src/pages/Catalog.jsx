import { useState } from 'react'
import { useStore } from '../App'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { CATEGORIES, categoryName } from '../lib/util'

const SORT = {
  pilihan: ['Pilihan toko', () => 0],
  murah: ['Harga terendah', (a, b) => a.price - b.price],
  mahal: ['Harga tertinggi', (a, b) => b.price - a.price],
}

export default function Catalog({ query }) {
  const { products } = useStore()
  const [sort, setSort] = useState('pilihan')
  const cat = query.get('kategori')
  const q = (query.get('cari') || '').trim()
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = products
    .filter((p) => !cat || p.category === cat)
    .filter((p) => {
      const text = `${p.name} ${p.material} ${p.description} ${categoryName(p.category)}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
    .sort(SORT[sort][1])
  const title = q ? `Hasil untuk “${q}”` : cat ? categoryName(cat) : 'Semua produk'
  return (
    <div className="wrap section first">
      <h1 className="catalog-title">{title}</h1>
      <div className="filters">
        <div className="chips" role="navigation" aria-label="Saring kategori">
          <a href="#/produk" aria-current={!cat && !q ? 'true' : undefined}>Semua</a>
          {CATEGORIES.map((c) => <a key={c.id} href={`#/produk?kategori=${c.id}`} aria-current={cat === c.id ? 'true' : undefined}>{c.name}</a>)}
        </div>
        <span className="muted count">{list.length} produk</span>
        <label className="sort"><span>Urutkan</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORT).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
      </div>
      {list.length ? (
        <div className="grid">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      ) : (
        <div className="empty">
          <Icon name="search" size={56} />
          <p>{q ? 'Tidak ada produk yang cocok. Coba kata lain, misalnya “tas” atau “katun”.' : 'Belum ada produk di kategori ini.'}</p>
          <a className="button" href="#/produk">Lihat semua produk</a>
        </div>
      )}
    </div>
  )
}
