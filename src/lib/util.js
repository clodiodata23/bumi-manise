import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export const CATEGORIES = [
  { id: 'fashion', name: 'Fashion', photo: 'kemeja' },
  { id: 'kerajinan', name: 'Kerajinan', photo: 'topi' },
  { id: 'daur-ulang', name: 'Daur ulang', photo: 'totebag' },
  { id: 'alami', name: 'Produk alami', photo: 'sabun' },
  { id: 'rempah', name: 'Rempah Maluku', photo: 'cengkeh' },
]
export const categoryName = (id) => CATEGORIES.find((c) => c.id === id)?.name || id

export const STATUS = {
  baru: 'Menunggu pembayaran',
  dicek: 'Pembayaran dicek',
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
// Ada sesi admin di perangkat ini? Hanya untuk tampilan menu; izin sebenarnya dicek database.
export const signedIn = () => { try { return Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)) } catch { return false } }
let moves = 0
export const goBack = () => (moves > 0 ? history.back() : go('/'))

// Gambar produk yang sama disambungkan antar halaman, jadi terlihat membesar atau mengecil.
const slugOf = (path) => (/^\/produk\/./.test(path) ? path.split('/')[2] : null)
const cardPicture = (slug) => [...document.querySelectorAll('.card > a, .row-item > a')].find((a) => {
  const b = a.getBoundingClientRect()
  return a.getAttribute('href') === `#/produk/${slug}` && b.bottom > 0 && b.top < innerHeight
})?.querySelector('.picture')

export function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    let last = route.path
    const trail = [location.hash]
    const scrolls = {}
    const on = () => {
      moves++
      const next = parse()
      if (next.path === last) { trail[trail.length - 1] = location.hash; return setRoute(next) }
      const from = last
      last = next.path
      scrolls[from] = scrollY
      const back = trail.length > 1 && trail[trail.length - 2] === location.hash
      if (back) trail.pop()
      else trail.push(location.hash)
      const update = () => {
        flushSync(() => setRoute(next))
        window.scrollTo(0, back ? scrolls[next.path] || 0 : 0)
      }
      if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return update()
      const opening = slugOf(next.path)
      const closing = slugOf(from)
      let named = opening && !closing ? cardPicture(opening) : null
      if (named) named.style.viewTransitionName = 'produk'
      const t = document.startViewTransition(() => {
        if (named) named.style.viewTransitionName = ''
        update()
        named = closing && !opening ? cardPicture(closing) : null
        if (named) named.style.viewTransitionName = 'produk'
      })
      t.ready.catch(() => {})
      t.finished.catch(() => {}).then(() => { if (named) named.style.viewTransitionName = '' })
    }
    history.scrollRestoration = 'manual'
    addEventListener('hashchange', on)
    return () => { removeEventListener('hashchange', on) }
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

// Pesanan yang pernah dibuat di perangkat ini, supaya pembeli tidak perlu mengetik kode lagi.
export function remember(order) {
  try {
    const old = JSON.parse(localStorage.getItem('bm-pesanan')) || []
    localStorage.setItem('bm-pesanan', JSON.stringify([order, ...old.filter((o) => o.code !== order.code)].slice(0, 20)))
  } catch { /* penyimpanan browser dimatikan */ }
}
