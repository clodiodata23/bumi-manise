import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import { calm } from '../lib/motion'
import { categoryName, go, rupiah } from '../lib/util'
import { Picture } from './Picture'
import Icon from './Icon'

export const matches = (products, q) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return products.filter((p) => {
    const text = `${p.name} ${p.material} ${p.description} ${categoryName(p.category)}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

export default function Search({ route }) {
  const { products } = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(0)
  const box = useRef(null)
  useEffect(() => { setQ(route.query.get('cari') || ''); setOpen(false) }, [route])

  // Contoh pencarian berganti memakai nama produk yang benar-benar dijual.
  useEffect(() => {
    if (calm() || products.length < 2) return
    const id = setInterval(() => { if (!document.hidden) setHint((h) => h + 1) }, 3200)
    return () => clearInterval(id)
  }, [products.length])

  const text = q.trim()
  const found = text.length > 1 ? matches(products, text).slice(0, 5) : []
  const show = open && found.length > 0
  const submit = (e) => {
    e.preventDefault()
    setOpen(false)
    document.activeElement?.blur()
    go(text ? `/produk?cari=${encodeURIComponent(text)}` : '/produk')
  }
  return (
    <form className="search" role="search" ref={box} onSubmit={submit}
      onBlur={(e) => { if (!box.current.contains(e.relatedTarget)) setOpen(false) }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      <Icon name="search" size={20} />
      <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)}
        placeholder={hint && products.length ? `Cari ${products[hint % products.length].name.toLowerCase()}` : 'Cari di Bumi Manise'} aria-label="Cari produk" enterKeyHint="search" autoComplete="off" />
      {show && (
        <ul className="suggest" aria-label="Saran produk">
          {found.map((p) => (
            <li key={p.id}><a href={`#/produk/${p.slug}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); document.activeElement?.blur() }}>
              <Picture product={p} /><span>{p.name}</span><strong>{rupiah(p.price)}</strong>
            </a></li>
          ))}
        </ul>
      )}
    </form>
  )
}
