import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import mark from '../assets/mark.webp'
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from '../lib/api'
import { CATEGORIES, categoryName, rupiah, STATUS, waLink } from '../lib/util'
import { ART_TYPES, Picture } from '../components/Art'
import Icon from '../components/Icon'

const db = createClient(SUPABASE_URL, SUPABASE_KEY)
// Pesan galat dari server diterjemahkan supaya jelas apa yang harus dilakukan.
const explain = (error) => {
  const m = error.message || ''
  if (error.code === 'P0001') return m
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Tidak ada koneksi. Periksa internet lalu coba lagi.'
  if (error.code === '42501' || /jwt|row-level security|unauthorized/i.test(m)) return 'Sesi Anda sudah berakhir. Klik Keluar, lalu masuk lagi.'
  if (error.code === '23514' || error.code === '22003') return 'Ada isian yang nilainya tidak diperbolehkan. Periksa harga, stok, dan nama.'
  if (/mime|size/i.test(m)) return 'Foto terlalu besar atau jenis filenya tidak didukung.'
  return `Belum bisa disimpan. (${m})`
}
const run = async (q) => { const { data, error } = await q; if (error) throw new Error(explain(error)); return data }
// Perubahan yang tidak mengenai baris mana pun berarti ditolak, bukan berhasil.
const change = async (q) => {
  const rows = await run(q.select('id'))
  if (!rows.length) throw new Error('Perubahan ditolak. Klik Keluar, lalu masuk lagi.')
}

const Notify = createContext(() => {})
const useNotify = () => useContext(Notify)
const ART_NAMES = { shirt: 'Kemeja', tee: 'Kaos', tote: 'Totebag', basket: 'Tas anyam', hat: 'Topi', scarf: 'Selendang', pouch: 'Dompet', soap: 'Sabun', jar: 'Toples', sandal: 'Sandal' }

export default function Admin({ onChanged }) {
  const [who, setWho] = useState('loading') // loading | out | denied | error | admin
  const [email, setEmail] = useState('')
  const [tab, setTab] = useState('pesanan')
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const notify = useCallback((text, bad = false) => {
    clearTimeout(timer.current)
    setToast({ text, bad, id: Date.now() })
    timer.current = setTimeout(() => setToast(null), bad ? 8000 : 3500)
  }, [])

  useEffect(() => {
    if (DEMO) return setWho('demo')
    const check = async (session) => {
      if (!session) return setWho('out')
      setEmail(session.user.email)
      const { data, error } = await db.rpc('am_i_admin')
      if (error) return setWho((w) => (w === 'admin' ? w : 'error')) // koneksi putus bukan berarti bukan admin
      setWho(data ? 'admin' : 'denied')
    }
    db.auth.getSession().then(({ data }) => check(data.session))
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => check(s), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <Notify.Provider value={notify}>
    <div className="admin">
      <header className="header"><div className="wrap header-row">
        <a className="brand" href="#/"><img src={mark} alt="" width="42" height="50" /><span>Admin<br />toko</span></a>
        {who === 'admin' && (
          <nav className="tabs" aria-label="Bagian admin">
            {[['pesanan', 'Pesanan'], ['produk', 'Produk'], ['toko', 'Info toko']].map(([id, n]) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{n}</button>
            ))}
          </nav>
        )}
        {(who === 'admin' || who === 'denied') && <button className="button outline small" onClick={() => db.auth.signOut()}>Keluar</button>}
      </div></header>
      <main className="wrap section first">
        {who === 'loading' && <p className="status">Memeriksa akun…</p>}
        {who === 'demo' && <p>Halaman admin hanya aktif di toko yang sebenarnya.</p>}
        {who === 'out' && <Login />}
        {who === 'error' && <div className="empty"><h1>Belum bisa memeriksa akun</h1><p>Periksa internet lalu muat ulang halaman ini.</p><button className="button" onClick={() => location.reload()}>Muat ulang</button></div>}
        {who === 'denied' && <div className="empty"><h1>Akun ini belum menjadi admin</h1><p>{email} sudah masuk, tetapi belum terdaftar sebagai admin toko. Ikuti langkah “Membuat admin” di PANDUAN.md.</p></div>}
        {who === 'admin' && tab === 'pesanan' && <Orders />}
        {who === 'admin' && tab === 'produk' && <Products onChanged={onChanged} />}
        {who === 'admin' && tab === 'toko' && <Settings onChanged={onChanged} />}
      </main>
      <div className="toast-area" role="status" aria-live="polite">
        {toast && <p key={toast.id} className={toast.bad ? 'toast bad' : 'toast'}><Icon name={toast.bad ? 'close' : 'check'} size={20} />{toast.text}</p>}
      </div>
    </div>
    </Notify.Provider>
  )
}

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    const f = new FormData(e.currentTarget)
    const { error } = await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') })
    setBusy(false)
    if (error) setError(error.code === 'invalid_credentials' ? 'Email atau kata sandi salah.' : 'Belum bisa masuk. Periksa internet lalu coba lagi.')
  }
  return (
    <form className="fields login" onSubmit={submit}>
      <h1>Masuk admin</h1>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" /></div>
      <div className="field"><label htmlFor="password">Kata sandi</label><input id="password" name="password" type="password" required autoComplete="current-password" /></div>
      <button className="button wide" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

const blurOnEnter = (e) => { if (e.key === 'Enter') e.currentTarget.blur() }

function Orders() {
  const notify = useNotify()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const load = useCallback(() => run(db.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(200)).then(setOrders).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])
  const save = async (id, patch, done) => {
    try { await change(db.from('orders').update(patch).eq('id', id)); notify(done) } catch (e) { notify(e.message, true) }
    load()
  }
  if (!orders) return <p className="status">{error || 'Memuat pesanan…'}</p>
  const list = orders.filter((o) => !filter || o.status === filter)
  return (
    <>
      <div className="heading"><h1>Pesanan</h1>
        <label className="sort">Status<select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Semua</option>{Object.entries(STATUS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!list.length && <p className="empty">Belum ada pesanan. Pesanan baru muncul di sini.</p>}
      <div className="orders">
        {list.map((o) => (
          <article key={o.id} className="order">
            <div>
              <h2>{o.customer_name}</h2>
              <p className="muted">{o.code}, {new Date(o.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <p>{o.address}, {o.city} {o.postal_code}</p>
              {o.note && <p>Catatan: {o.note}</p>}
              <a className="link" target="_blank" rel="noreferrer" href={waLink(o.phone, `Halo ${o.customer_name}, terima kasih sudah memesan di Bumi Manise (${o.code}). ${o.shipping == null ? '' : `Total dengan ongkos kirim: ${rupiah(o.subtotal + o.shipping)}.`}`)}>Chat {o.phone}</a>
            </div>
            <ul className="plain">{o.order_items.map((i) => <li key={i.id}><span>{i.name}{i.size && ` (${i.size})`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
              <li><span>Total</span><b>{rupiah(o.subtotal + (o.shipping || 0))}</b></li></ul>
            <div className="order-edit">
              <label>Status<select value={o.status} onChange={(e) => save(o.id, { status: e.target.value }, `Status diubah: ${STATUS[e.target.value]}`)}>{Object.entries(STATUS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
              <label>Ongkos kirim (Rp)<input type="number" min="0" defaultValue={o.shipping ?? ''} onBlur={(e) => { const v = e.target.value === '' ? null : Math.max(0, Math.round(+e.target.value)); if (v !== o.shipping) save(o.id, { shipping: v }, 'Ongkos kirim tersimpan') }} onKeyDown={blurOnEnter} /></label>
              <label>Nomor resi<input defaultValue={o.tracking_no} onBlur={(e) => e.target.value !== o.tracking_no && save(o.id, { tracking_no: e.target.value.trim() }, 'Nomor resi tersimpan')} onKeyDown={blurOnEnter} /></label>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

const BLANK = { name: '', category: 'fashion', price: '', stock: 1, sizes: [], description: '', material: '', care: '', image_url: null, art: 'shirt', tone: 'daun', active: true, featured: false }

function Products({ onChanged }) {
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => run(db.from('products').select('*').order('created_at', { ascending: false }).order('name')).then(setRows).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])
  const refresh = () => { load(); onChanged() }
  if (edit) return <ProductForm initial={edit} onDone={(changed) => { setEdit(null); if (changed) refresh() }} />
  if (!rows) return <p className="status">{error || 'Memuat produk…'}</p>
  return (
    <>
      <div className="heading"><h1>Produk</h1><button className="button" onClick={() => setEdit(BLANK)}>Tambah produk</button></div>
      <ul className="rows">
        {rows.map((p) => (
          <li key={p.id}><Picture product={p} />
            <div><strong>{p.name}</strong><span className="muted">{categoryName(p.category)}, stok {p.stock}{!p.active && ', disembunyikan'}</span></div>
            <b>{rupiah(p.price)}</b>
            <button className="button outline small" onClick={() => setEdit(p)} aria-label={`Ubah ${p.name}`}>Ubah</button>
          </li>
        ))}
      </ul>
    </>
  )
}

// Foto diperkecil di browser supaya halaman toko tetap cepat.
async function shrink(file) {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 1200 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Foto tidak bisa dibaca.'))), 'image/jpeg', 0.84))
}

function ProductForm({ initial, onDone }) {
  const notify = useNotify()
  const [p, setP] = useState({ ...initial, sizes: initial.sizes.join(', ') })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const upload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setBusy(true); setError('')
    try {
      const blob = await shrink(file).catch(() => { throw new Error('Foto tidak bisa dibaca. Pakai file JPG, PNG, atau WebP.') })
      const path = `${crypto.randomUUID()}.jpg`
      await run(db.storage.from('produk').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }))
      const url = db.storage.from('produk').getPublicUrl(path).data.publicUrl
      setP((x) => ({ ...x, image_url: url }))
      notify('Foto siap. Klik Simpan produk.')
    } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const save = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const { id, created_at, ...rest } = p
    const row = { ...rest, price: Math.round(+p.price), stock: Math.round(+p.stock), sizes: [...new Set(p.sizes.split(',').map((s) => s.trim()).filter(Boolean))] }
    try {
      if (id) await change(db.from('products').update(row).eq('id', id))
      else {
        const base = p.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'produk'
        await change(db.from('products').insert({ ...row, slug: `${base}-${Math.random().toString(36).slice(2, 6)}` }))
      }
      notify(id ? 'Produk tersimpan' : 'Produk ditambahkan')
      onDone(true)
    } catch (err) { setError(err.message); setBusy(false) }
  }
  const remove = async () => {
    if (!confirm(`Hapus ${p.name}? Produk tidak bisa dikembalikan. Kalau hanya ingin berhenti menjual sementara, sembunyikan saja.`)) return
    try { await change(db.from('products').delete().eq('id', p.id)); notify('Produk dihapus'); onDone(true) } catch (err) { setError(err.message) }
  }
  return (
    <form className="fields product-form" onSubmit={save}>
      <h1>{p.id ? 'Ubah produk' : 'Tambah produk'}</h1>
      <div className="photo"><Picture product={{ ...p, name: p.name || 'Foto produk' }} />
        <div className="field"><label htmlFor="foto">Foto produk</label><input id="foto" type="file" accept="image/*" onChange={upload} />
          <span className="muted">Foto terang dengan latar polos paling bagus. Tanpa foto, toko memakai gambar ilustrasi.</span>
          {!p.image_url && <label>Ilustrasi<select value={p.art} onChange={set('art')}>{ART_TYPES.map((a) => <option key={a} value={a}>{ART_NAMES[a]}</option>)}</select></label>}
        </div>
      </div>
      <div className="field"><label htmlFor="f-name">Nama produk</label><input id="f-name" required minLength="2" maxLength="120" value={p.name} onChange={set('name')} /></div>
      <div className="field half"><label htmlFor="f-price">Harga (Rp)</label><input id="f-price" type="number" min="0" max="2000000000" required value={p.price} onChange={set('price')} /></div>
      <div className="field half"><label htmlFor="f-stock">Stok</label><input id="f-stock" type="number" min="0" required value={p.stock} onChange={set('stock')} /></div>
      <div className="field half"><label htmlFor="f-cat">Kategori</label><select id="f-cat" value={p.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div className="field half"><label htmlFor="f-sizes">Ukuran</label><input id="f-sizes" value={p.sizes} onChange={set('sizes')} placeholder="S, M, L" /><span className="muted">Pisahkan dengan koma. Kosongkan jika tanpa ukuran.</span></div>
      <div className="field"><label htmlFor="f-desc">Deskripsi</label><textarea id="f-desc" rows="4" value={p.description} onChange={set('description')} /></div>
      <div className="field half"><label htmlFor="f-mat">Bahan</label><input id="f-mat" value={p.material} onChange={set('material')} /></div>
      <div className="field half"><label htmlFor="f-care">Perawatan</label><input id="f-care" value={p.care} onChange={set('care')} /></div>
      <label className="check"><input type="checkbox" checked={p.active} onChange={set('active')} />Tampilkan di toko</label>
      <label className="check"><input type="checkbox" checked={p.featured} onChange={set('featured')} />Utamakan di beranda</label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan produk'}</button>
        <button type="button" className="button outline" onClick={() => onDone(false)}>Batal</button>
        {p.id && <button type="button" className="link danger" onClick={remove}>Hapus produk</button>}
      </div>
    </form>
  )
}

const SETTINGS = [
  ['whatsapp', 'Nomor WhatsApp toko', 'Contoh: 0812 3456 7890. Pembeli diarahkan ke nomor ini.'],
  ['payment_info', 'Cara bayar', 'Tampil setelah pesanan dibuat, misalnya nama bank dan nomor rekening.', true],
  ['announcement', 'Pengumuman', 'Baris kecil di paling atas toko. Kosongkan jika tidak perlu.'],
  ['address', 'Alamat toko', ''],
  ['instagram', 'Instagram', 'Nama akun saja, tanpa tautan.'],
]
function Settings({ onChanged }) {
  const notify = useNotify()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { run(db.from('store_settings').select('*').eq('id', 1).single()).then(setS).catch((e) => setError(e.message)) }, [])
  if (!s) return <p className="status">{error || 'Memuat info toko…'}</p>
  const save = async (e) => {
    e.preventDefault()
    setError('')
    if (s.whatsapp.trim() && !/^\d{9,15}$/.test(s.whatsapp.replace(/\D/g, ''))) {
      setError('Nomor WhatsApp harus 9 sampai 15 angka.')
      return document.getElementById('whatsapp').focus()
    }
    const row = Object.fromEntries(SETTINGS.map(([k]) => [k, s[k].trim()]))
    setBusy(true)
    try { await change(db.from('store_settings').update(row).eq('id', 1)); notify('Info toko tersimpan'); onChanged() } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <form className="fields product-form" onSubmit={save} noValidate>
      <h1>Info toko</h1>
      {SETTINGS.map(([k, n, hint, area]) => {
        const Tag = area ? 'textarea' : 'input'
        return <div key={k} className="field"><label htmlFor={k}>{n}</label><Tag id={k} rows={area ? 4 : undefined} value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />{hint && <span className="muted">{hint}</span>}</div>
      })}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan info toko'}</button>
    </form>
  )
}
