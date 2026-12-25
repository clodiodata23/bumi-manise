import { useEffect, useState } from 'react'

export const CATEGORIES = [
  { id: 'fashion', name: 'Fashion', art: 'shirt', tone: 'laut' },
  { id: 'daur-ulang', name: 'Daur ulang', art: 'tote', tone: 'daun' },
  { id: 'kerajinan', name: 'Kerajinan', art: 'basket', tone: 'emas' },
  { id: 'alami', name: 'Produk alami', art: 'soap', tone: 'krem' },
  { id: 'rempah', name: 'Rempah Maluku', art: 'jar', tone: 'cengkeh' },
]
export const categoryName = (id) => CATEGORIES.find((c) => c.id === id)?.name || id

export const STATUS = {
  baru: 'Menunggu konfirmasi',
  dibayar: 'Sudah dibayar',
  dikirim: 'Sedang dikirim',
  selesai: 'Selesai',
  batal: 'Dibatalkan',
}

const idr = new Intl.NumberFormat('id-ID')
export const rupiah = (n) => 'Rp' + idr.format(n || 0)

export const waLink = (number, text) => {
  const n = String(number || '').replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628')
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null
}

// Alamat halaman memakai tanda # supaya tautan apa pun aman dibuka langsung di GitHub Pages.
const parse = () => {
  const [path, query] = (location.hash.replace(/^#/, '') || '/').split('?')
  return { path, parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(query) }
}
export const go = (to) => { location.hash = to }
let moves = 0
export const goBack = () => (moves > 0 ? history.back() : go('/'))
export function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    let last = route.path
    const on = () => {
      moves++
      const next = parse()
      if (next.path !== last) window.scrollTo(0, 0)
      last = next.path
      setRoute(next)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return route
}

export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* penyimpanan browser dimatikan */ }
  }, [key, value])
  return [value, setValue]
}
