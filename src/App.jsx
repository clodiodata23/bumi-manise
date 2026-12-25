import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import mark from './assets/mark.webp'
import logo from './assets/logo.webp'
import { DEMO, loadStore } from './lib/api'
import { CATEGORIES, goBack, rupiah, useRoute, useStored } from './lib/util'
import { account as readAccount, checkAdmin, returning } from './lib/auth'
import Icon from './components/Icon'
import Search from './components/Search'
import BuySheet from './components/BuySheet'
import { Picture } from './components/Picture'
import Home from './pages/Home'
import Account from './pages/Account'
import Catalog, { Favorites } from './pages/Catalog'
import Product from './pages/Product'
import Checkout from './pages/Checkout'
import Track from './pages/Track'
import SignIn from './pages/SignIn'

const Admin = lazy(() => import('./pages/Admin'))
const Store = createContext(null)
export const useStore = () => useContext(Store)

export default function App() {
  const route = useRoute()
  const [state, setState] = useState({ status: 'loading', products: [], settings: {} })
  const [cart, setCart] = useStored('bm-keranjang', [])
  const [favorites, setFavorites] = useStored('bm-favorit', [])
  const [cartOpen, setCartOpen] = useState(false)
  const [sheet, setSheet] = useState(null)
  const [snack, setSnack] = useState(null)
  const [account, setAccount] = useState(readAccount)
  const [entering, setEntering] = useState(!!returning)
  const timer = useRef()
  useEffect(() => {
    const read = () => setAccount(readAccount())
    addEventListener('bm-akun', read); addEventListener('storage', read)
    checkAdmin()
    // Baru kembali dari halaman Google.
    returning?.then((problem) => {
      read(); setEntering(false)
      if (problem) { setSnack({ id: 'masuk', bad: true, text: problem }); timer.current = setTimeout(() => setSnack(null), 7000) }
    })
    return () => { removeEventListener('bm-akun', read); removeEventListener('storage', read) }
  }, [])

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

  const add = (product, size = '', qty = 1, tell = true) => {
    const before = lines.find((l) => l.id === product.id && l.size === size)?.qty || 0
    setCart((c) => {
      const found = c.find((l) => l.id === product.id && l.size === size)
      if (!found) return [...c, { id: product.id, size, qty }]
      return c.map((l) => (l === found ? { ...l, qty: Math.min(l.qty + qty, product.stock) } : l))
    })
    if (!tell) return
    clearTimeout(timer.current)
    setSnack({ id: Date.now(), ok: before + qty <= product.stock, text: before + qty > product.stock ? `Stok hanya ${product.stock}, jumlah disesuaikan` : 'Masuk keranjang' })
    timer.current = setTimeout(() => setSnack(null), 4000)
  }

  const store = {
    ...state, account, reload, lines, add, setQty,
    favorites,
    toggleFavorite: (id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [id, ...f])),
    choose: (product, mode, startQty) => setSheet({ product, mode, startQty }),
    clearCart: () => setCart([]),
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.qty * l.product.price, 0),
    openCart: () => { setSnack(null); setCartOpen(true) },
  }

  const [page, arg] = route.parts
  useEffect(() => { setCartOpen(false); setSheet(null) }, [route.path])

  if (entering) return <p className="wrap status" role="status">Sedang masuk…</p>
  if (page === 'admin') {
    return <Suspense fallback={<p className="wrap status">Memuat halaman admin…</p>}><Admin section={arg} google={!!state.settings.require_login} onChanged={reload} /></Suspense>
  }

  let view
  if (state.status === 'loading') view = <Loading />
  else if (state.status === 'error') view = <LoadError message={state.error} retry={reload} />
  else if (!page) view = <Home route={route} />
  else if (page === 'produk' && arg) view = <Product key={arg} slug={arg} />
  else if (page === 'produk') view = <Catalog query={route.query} />
  else if (page === 'pesan') view = <Checkout />
  else if (page === 'favorit') view = <Favorites />
  else if (page === 'akun') view = <Account />
  else if (page === 'masuk') view = account ? <Account /> : <SignIn />
  else if (page === 'cek-pesanan') view = <Track key={route.query.get('kode')} query={route.query} />
  else view = <NotFound />

  return (
    <Store.Provider value={store}>
      <a className="skip" href="#isi" onClick={(e) => { e.preventDefault(); document.getElementById('isi').focus() }}>Langsung ke isi</a>
      {DEMO && <p className="announce">Pratinjau dengan produk contoh. Pesanan tidak dikirim.</p>}
      {state.settings.announcement && <p className="announce">{state.settings.announcement}</p>}
      <Header route={route} />
      <main id="isi" tabIndex={-1}>{view}</main>
      <Footer />
      {!['pesan', 'cek-pesanan', 'akun'].includes(page) && !(page === 'produk' && arg) && <CartBar />}
      <TabBar route={route} />
      <Cart open={cartOpen} onClose={() => setCartOpen(false)} />
      {sheet && <BuySheet key={sheet.product.id + sheet.mode} {...sheet} onClose={() => setSheet(null)} />}
      <div className="snack-area" role="status" aria-live="polite">
        {snack && <p key={snack.id} className={snack.ok ? 'snack ok' : 'snack'}><Icon name={snack.bad ? 'alert' : 'check'} size={20} />{snack.text}{!snack.bad && <button onClick={store.openCart}>Lihat keranjang</button>}</p>}
      </div>
    </Store.Provider>
  )
}

function Header({ route }) {
  const { count, openCart, account } = useStore()
  const [page, arg] = route.parts
  const current = page === 'produk' && !arg ? (route.query.get('cari') ? null : route.query.get('kategori') || 'semua') : null
  const title = { pesan: 'Pemesanan', 'cek-pesanan': route.query.get('kode') ? 'Detail pesanan' : null }[page]
  const sub = title || (page === 'produk' && arg)
  return (
    <header className={`header${sub ? ' sub' : ''}${title ? ' titled' : ''}${page ? '' : ' at-home'}`}>
      <div className="wrap header-row">
        <button className="icon-button back" onClick={goBack} aria-label="Kembali"><Icon name="back" size={24} /></button>
        <a className="brand" href="#/" aria-label="Bumi Manise, ke beranda">
          <img src={mark} alt="" width="42" height="50" /><span>Bumi<br />Manise</span>
        </a>
        {title && <span className="bar-title" aria-hidden="true">{title}</span>}
        <Search route={route} />
        <nav className="top-links" aria-label="Akun">
          <a href="#/cek-pesanan" aria-current={page === 'cek-pesanan' ? 'page' : undefined}><Icon name="box" />Pesanan</a>
          <a href="#/akun" aria-current={page === 'akun' ? 'page' : undefined}><Icon name="user" />Akun</a>
        </nav>
        {account?.admin ? <a className="admin-link" href="#/admin/produk"><Icon name="store" size={18} />Kelola toko</a> : !account && <a className="admin-link" href="#/masuk"><Icon name="user" size={18} />Masuk</a>}
        <a className="icon-button fav-link" href="#/favorit" aria-label="Favorit"><Icon name="heart" size={23} /></a>
        <button className="icon-button cart-button" onClick={openCart} aria-label={`Buka keranjang, ${count} barang`}>
          <Icon name="bag" size={24} />{count > 0 && <b>{count > 99 ? '99+' : count}</b>}
        </button>
      </div>
      <nav className="wrap nav" aria-label="Kategori">
        <a href="#/produk" aria-current={current === 'semua' ? 'page' : undefined}>Semua produk</a>
        {CATEGORIES.map((c) => (
          <a key={c.id} href={`#/produk?kategori=${c.id}`} aria-current={current === c.id ? 'page' : undefined}>{c.name}</a>
        ))}
      </nav>
    </header>
  )
}

function TabBar({ route }) {
  const at = route.parts[0] || 'home'
  // Di halaman produk, pemesanan, dan pembayaran, ruang bawah dipakai tombol.
  if ((at === 'produk' && route.parts[1]) || at === 'pesan' || route.query.get('kode')) return null
  return (
    <nav className="tabbar" aria-label="Menu utama">
      {[['home', '#/', 'home', 'Beranda'], ['produk', '#/produk', 'search', 'Cari'], ['cek-pesanan', '#/cek-pesanan', 'box', 'Pesanan'], ['akun', '#/akun', 'user', 'Akun']].map(([id, to, icon, n]) => (
        <a key={id} href={to} aria-current={at === id ? 'page' : undefined}><Icon name={icon} size={22} />{n}</a>
      ))}
    </nav>
  )
}

// Ringkasan keranjang yang selalu terlihat di HP.
function CartBar() {
  const { count, total, openCart } = useStore()
  if (!count) return null
  return <button className="cartbar" onClick={openCart} aria-label={`Lihat keranjang, ${count} barang`}><i><Icon name="bag" /></i><span><strong>{rupiah(total)}</strong><small>{count} barang di keranjang</small></span><b>Lihat</b></button>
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
  const { lines, total, count, setQty } = useStore()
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
          <button className="icon-button" onClick={onClose} aria-label="Tutup keranjang"><Icon name="back" size={24} /></button>
          <h2 id="judul-keranjang">Keranjang{count > 0 && ` (${count})`}</h2>
        </div>
        {lines.length === 0 ? (
          <div className="empty">
            <Icon name="bag" size={56} />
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
                      <button className="icon-button" onClick={() => setQty(l.id, l.size, 0)} aria-label={`Hapus ${l.product.name}`}><Icon name="trash" size={20} /></button>
                      <Stepper value={l.qty} max={Math.min(l.product.stock, 99)} name={l.product.name} onChange={(n) => setQty(l.id, l.size, n)} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="drawer-foot">
              <dl className="sums"><div><dt>Subtotal</dt><dd>{rupiah(total)}</dd></div><div><dt>Ongkos kirim</dt><dd>Dihitung saat memesan</dd></div></dl>
              <a className="button wide" href="#/pesan" onClick={onClose}>Lanjut memesan</a>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}

function Footer() {
  const { settings } = useStore()
  return (
    <footer className="footer"><div className="wrap">
      <img src={logo} alt="Bumi Manise. Dari Bumi Maluku, Untuk Dunia." width="282" height="150" loading="lazy" />
      <p className="muted">{settings.address && <>{settings.address}<br /></>}© {new Date().getFullYear()} Bumi Manise</p>
      <nav aria-label="Tautan bawah"><a href="#/produk">Produk</a><a href="#/cek-pesanan">Cek pesanan</a><a href="#/akun">Bantuan</a><a href="./privasi.html">Privasi</a></nav>
    </div></footer>
  )
}

const Loading = () => (
  <div className="wrap section" role="status" aria-label="Memuat produk">
    <div className="grid">{Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton" />)}</div>
  </div>
)
const LoadError = ({ message, retry }) => (
  <div className="wrap section empty"><Icon name="alert" size={56} /><h1>Produk belum bisa dimuat</h1><p>{message}</p><button className="button" onClick={retry}>Coba lagi</button></div>
)
export const NotFound = () => (
  <div className="wrap section empty"><Icon name="search" size={56} /><h1>Halaman tidak ditemukan</h1><p>Tautannya mungkin salah atau produknya sudah tidak dijual.</p><a className="button" href="#/produk">Lihat semua produk</a></div>
)
