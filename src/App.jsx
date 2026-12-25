import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import mark from './assets/mark.webp'
import logo from './assets/logo.webp'
import { DEMO, loadStore } from './lib/api'
import { CATEGORIES, go, rupiah, useRoute, useStored, waLink } from './lib/util'
import Icon from './components/Icon'
import { Picture } from './components/Art'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import Product from './pages/Product'
import Checkout from './pages/Checkout'
import Track from './pages/Track'

const Admin = lazy(() => import('./pages/Admin'))
const Store = createContext(null)
export const useStore = () => useContext(Store)

export default function App() {
  const route = useRoute()
  const [state, setState] = useState({ status: 'loading', products: [], settings: {} })
  const [cart, setCart] = useStored('bm-keranjang', [])
  const [cartOpen, setCartOpen] = useState(false)

  const reload = useCallback(() => {
    setState((s) => ({ ...s, status: s.products.length ? 'ready' : 'loading' }))
    loadStore()
      .then((d) => setState({ status: 'ready', ...d }))
      .catch((e) => setState((s) => (s.products.length ? s : { ...s, status: 'error', error: e.message })))
  }, [])
  useEffect(reload, [reload])

  // Harga dan stok selalu diambil dari data terbaru, bukan dari isi keranjang lama.
  const lines = useMemo(() => cart.flatMap((c) => {
    const product = state.products.find((p) => p.id === c.id)
    return product && product.stock > 0 ? [{ ...c, product, qty: Math.min(c.qty, product.stock, 99) }] : []
  }), [cart, state.products])

  const setQty = (id, size, qty) => setCart((c) => qty < 1
    ? c.filter((l) => !(l.id === id && l.size === size))
    : c.map((l) => (l.id === id && l.size === size ? { ...l, qty } : l)))

  const add = (product, size = '', qty = 1, open = true) => {
    setCart((c) => {
      const found = c.find((l) => l.id === product.id && l.size === size)
      if (!found) return [...c, { id: product.id, size, qty }]
      return c.map((l) => (l === found ? { ...l, qty: Math.min(l.qty + qty, product.stock) } : l))
    })
    if (open) setCartOpen(true)
  }

  const store = {
    ...state, reload, lines, add, setQty,
    clearCart: () => setCart([]),
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.qty * l.product.price, 0),
    openCart: () => setCartOpen(true),
  }

  const [page, arg] = route.parts
  useEffect(() => { setCartOpen(false) }, [route.path])

  if (page === 'admin') {
    return <Suspense fallback={<p className="wrap status">Memuat halaman admin…</p>}><Admin onChanged={reload} /></Suspense>
  }

  let view
  if (page === 'cek-pesanan') view = <Track />
  else if (state.status === 'loading') view = <Loading />
  else if (state.status === 'error') view = <LoadError message={state.error} retry={reload} />
  else if (!page) view = <Home />
  else if (page === 'produk' && arg) view = <Product key={arg} slug={arg} />
  else if (page === 'produk') view = <Catalog query={route.query} />
  else if (page === 'pesan') view = <Checkout />
  else view = <NotFound />

  return (
    <Store.Provider value={store}>
      <a className="skip" href="#isi" onClick={(e) => { e.preventDefault(); document.getElementById('isi').focus() }}>Langsung ke isi</a>
      {DEMO && <p className="announce">Ini pratinjau dengan produk contoh. Pesanan tidak dikirim.</p>}
      {state.settings.announcement && <p className="announce">{state.settings.announcement}</p>}
      <Header route={route} />
      <main id="isi" tabIndex={-1}>{view}</main>
      <Footer />
      <TabBar route={route} />
      <Cart open={cartOpen} onClose={() => setCartOpen(false)} />
    </Store.Provider>
  )
}

function Header({ route }) {
  const { count, openCart } = useStore()
  const [q, setQ] = useState(route.query.get('cari') || '')
  useEffect(() => setQ(route.query.get('cari') || ''), [route])
  const current = route.parts[0] === 'produk' && !route.parts[1] ? route.query.get('kategori') || 'semua' : null
  return (
    <header className="header">
      <div className="wrap header-row">
        <a className="brand" href="#/" aria-label="Bumi Manise, ke beranda">
          <img src={mark} alt="" width="42" height="50" /><span>Bumi<br />Manise</span>
        </a>
        <nav className="nav" aria-label="Kategori">
          <a href="#/produk" aria-current={current === 'semua' ? 'page' : undefined}>Semua</a>
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#/produk?kategori=${c.id}`} aria-current={current === c.id ? 'page' : undefined}>{c.name}</a>
          ))}
        </nav>
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); go(q.trim() ? `/produk?cari=${encodeURIComponent(q.trim())}` : '/produk') }}>
          <Icon name="search" size={19} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk" aria-label="Cari produk" enterKeyHint="search" />
        </form>
        <a className="track-link" href="#/cek-pesanan">Cek pesanan</a>
        <button className="cart-button" onClick={openCart} aria-label={`Buka keranjang, ${count} barang`}>
          <Icon name="bag" />{count > 0 && <b>{count}</b>}
        </button>
      </div>
    </header>
  )
}

function TabBar({ route }) {
  const { count, openCart } = useStore()
  const at = route.parts[0] || 'home'
  const cur = (x) => (at === x ? 'page' : undefined)
  // Di halaman produk dan pemesanan, ruang bawah dipakai tombol beli.
  if ((at === 'produk' && route.parts[1]) || at === 'pesan') return null
  return (
    <nav className="tabbar" aria-label="Menu utama">
      <a href="#/" aria-current={cur('home')}><Icon name="home" />Beranda</a>
      <a href="#/produk" aria-current={cur('produk')}><Icon name="grid" />Produk</a>
      <button onClick={openCart}><span><Icon name="bag" />{count > 0 && <b>{count}</b>}</span>Keranjang</button>
      <a href="#/cek-pesanan" aria-current={cur('cek-pesanan')}><Icon name="box" />Pesanan</a>
    </nav>
  )
}

export function Stepper({ value, max, onChange, name, min = 1 }) {
  return (
    <div className="stepper" role="group" aria-label={`Jumlah ${name}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Kurangi"><Icon name="minus" size={18} /></button>
      <output>{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Tambah"><Icon name="plus" size={18} /></button>
    </div>
  )
}

function Cart({ open, onClose }) {
  const { lines, total, setQty } = useStore()
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="drawer" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="judul-keranjang">
      <div className="drawer-body">
        <div className="drawer-head">
          <h2 id="judul-keranjang">Keranjang</h2>
          <button className="icon-button" onClick={onClose} aria-label="Tutup keranjang"><Icon name="close" /></button>
        </div>
        {lines.length === 0 ? (
          <div className="empty">
            <p>Keranjang masih kosong.</p>
            <a className="button" href="#/produk" onClick={onClose}>Lihat produk</a>
          </div>
        ) : (
          <>
            <ul className="lines">
              {lines.map((l) => (
                <li key={l.id + l.size}>
                  <Picture product={l.product} />
                  <div>
                    <a href={`#/produk/${l.product.slug}`} onClick={onClose}>{l.product.name}</a>
                    {l.size && <span className="muted">Ukuran {l.size}</span>}
                    <strong>{rupiah(l.product.price)}</strong>
                    <div className="line-actions">
                      <Stepper value={l.qty} max={Math.min(l.product.stock, 99)} name={l.product.name} onChange={(n) => setQty(l.id, l.size, n)} />
                      <button className="icon-button" onClick={() => setQty(l.id, l.size, 0)} aria-label={`Hapus ${l.product.name}`}><Icon name="trash" size={20} /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="drawer-foot">
              <p className="total"><span>Subtotal</span><strong>{rupiah(total)}</strong></p>
              <p className="muted">Ongkos kirim dihitung penjual setelah pesanan masuk.</p>
              <a className="button wide" href="#/pesan" onClick={onClose}>Lanjut ke pemesanan</a>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}

function Footer() {
  const { settings } = useStore()
  const wa = waLink(settings.whatsapp, 'Halo Bumi Manise, saya mau bertanya.')
  const ig = (settings.instagram || '').replace(/^@/, '')
  return (
    <footer className="footer">
      <div className="wrap footer-row">
        <img src={logo} alt="Bumi Manise. Dari Bumi Maluku, Untuk Dunia." width="282" height="150" loading="lazy" />
        <nav aria-label="Belanja"><h2>Belanja</h2>
          {CATEGORIES.map((c) => <a key={c.id} href={`#/produk?kategori=${c.id}`}>{c.name}</a>)}
        </nav>
        <nav aria-label="Bantuan"><h2>Bantuan</h2>
          <a href="#/cek-pesanan">Cek pesanan</a>
          {wa && <a href={wa} target="_blank" rel="noreferrer">Chat WhatsApp</a>}
          {ig && <a href={`https://instagram.com/${encodeURIComponent(ig)}`} target="_blank" rel="noreferrer">Instagram</a>}
          {settings.address && <p>{settings.address}</p>}
        </nav>
      </div>
      <p className="wrap copyright">© {new Date().getFullYear()} Bumi Manise</p>
    </footer>
  )
}

const Loading = () => (
  <div className="wrap section" role="status" aria-label="Memuat produk">
    <div className="grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" />)}</div>
  </div>
)
const LoadError = ({ message, retry }) => (
  <div className="wrap section empty"><h1>Produk belum bisa dimuat</h1><p>{message}</p><button className="button" onClick={retry}>Coba lagi</button></div>
)
export const NotFound = () => (
  <div className="wrap section empty"><h1>Halaman tidak ditemukan</h1><p>Tautannya mungkin salah atau produknya sudah tidak dijual.</p><a className="button" href="#/produk">Lihat semua produk</a></div>
)
