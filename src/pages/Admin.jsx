import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import mark from '../assets/mark.webp'
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from '../lib/api'
import { CATEGORIES, rupiah, STATUS, waLink } from '../lib/util'
import { Picture } from '../components/Picture'
import Icon from '../components/Icon'
import { shrink } from '../lib/photo'
import samples from '../lib/contoh.json'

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

const TABS = ['ringkasan', 'pesanan', 'produk', 'toko']
export default function Admin({ section, onChanged }) {
  const [who, setWho] = useState('loading') // loading | out | denied | error | admin
  const [email, setEmail] = useState('')
  const [tab, setTab] = useState(TABS.includes(section) ? section : 'ringkasan')
  const [preset, setPreset] = useState('')
  const open = (id, filter = '') => { setPreset(filter); setTab(id); window.scrollTo(0, 0) }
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
    <div className={who === 'admin' ? 'admin in' : 'admin'}>
      <header className="header"><div className="wrap header-row">
        <a className="brand" href="#/"><img src={mark} alt="" width="42" height="50" /><span>Admin<br />toko</span></a>
        {who === 'admin' && (
          <nav className="tabs" aria-label="Bagian admin">
            {[['ringkasan', 'Ringkasan', 'chart'], ['pesanan', 'Pesanan', 'box'], ['produk', 'Produk', 'grid'], ['toko', 'Info toko', 'store']].map(([id, n, icon]) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}><i><Icon name={icon} /></i>{n}</button>
            ))}
          </nav>
        )}
 <span className="grow" />
        {who === 'admin' && <a className="button text small" href="#/">Lihat toko</a>}
        {(who === 'admin' || who === 'denied') && <button className="button outline small" onClick={() => db.auth.signOut()}>Keluar</button>}
      </div></header>
      <main className="wrap section first">
        {who === 'loading' && <p className="status">Memeriksa akun…</p>}
        {who === 'demo' && <div className="empty"><Icon name="store" size={48} /><h1>Ini hanya pratinjau</h1><p>Untuk masuk dan mengelola produk, buka toko Anda yang sebenarnya.</p><a className="button" href="https://bumi-manise.pages.dev/#/admin" target="_blank" rel="noreferrer">Buka admin toko</a></div>}
        {who === 'out' && <Login />}
        {who === 'error' && <div className="empty"><h1>Belum bisa memeriksa akun</h1><p>Periksa internet lalu muat ulang halaman ini.</p><button className="button" onClick={() => location.reload()}>Muat ulang</button></div>}
        {who === 'denied' && <div className="empty"><h1>Akun ini belum menjadi admin</h1><p>{email} sudah masuk, tetapi belum terdaftar sebagai admin toko. Ikuti langkah “Membuat admin” di PANDUAN.md.</p></div>}
        {who === 'admin' && tab === 'ringkasan' && <Dashboard open={open} />}
        {who === 'admin' && tab === 'pesanan' && <Orders preset={preset} />}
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
    <form className="fields block login" onSubmit={submit}>
      <img src={mark} alt="" width="58" height="70" />
      <h1>Masuk admin</h1>
      <p className="muted">Khusus pengelola toko. Pembeli tidak perlu login.</p>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" /></div>
      <div className="field"><label htmlFor="password">Kata sandi</label><input id="password" name="password" type="password" required autoComplete="current-password" /></div>
      <button className="button wide" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

const blurOnEnter = (e) => { if (e.key === 'Enter') e.currentTarget.blur() }

const NEXT = { baru: ['dibayar', 'Tandai sudah dibayar'], dicek: ['dibayar', 'Terima pembayaran'], dibayar: ['dikirim', 'Tandai dikirim'], dikirim: ['selesai', 'Tandai selesai'] }
const waktu = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const isSample = (p) => samples.some((c) => c.slug === p.slug && c.name === p.name && p.image_url === c.image_url)

function Dashboard({ open }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const since = new Date(Date.now() - 30 * 864e5).toISOString()
    Promise.all([
      run(db.from('orders').select('id, code, customer_name, status, subtotal, shipping, created_at').order('created_at', { ascending: false }).limit(1000)),
      run(db.from('products').select('*').order('stock')),
      run(db.from('store_settings').select('*').eq('id', 1).single()),
    ]).then(([orders, products, shop]) => setD({ orders, products, shop, sales: orders.filter((o) => o.created_at > since && ['dibayar', 'dikirim', 'selesai'].includes(o.status)) })).catch((e) => setError(e.message))
  }, [])
  if (!d) return error ? <p className="error status" role="alert">{error}</p> : <p className="status">Memuat ringkasan…</p>
  const num = (s) => d.orders.filter((o) => o.status === s).length
  const low = d.products.filter((p) => p.active && p.stock <= 5)
  const sample = d.products.filter((p) => p.active && isSample(p)).length
  const todo = [
    !d.shop.whatsapp && ['Isi nomor WhatsApp supaya pembeli bisa menghubungi Anda', 'toko'],
    !d.shop.qris_image && ['Unggah gambar QRIS supaya pembeli bisa langsung membayar', 'toko'],
    !d.shop.shipping_zones.length && ['Isi tarif ongkos kirim supaya total langsung terhitung', 'toko'],
    sample > 0 && [`${sample} produk contoh masih dijual. Ganti dengan produk asli.`, 'produk'],
  ].filter(Boolean)
  return (
    <>
      <h1>Ringkasan</h1>
      {todo.length > 0 && <ul className="todo">{todo.map(([t, to]) => <li key={t}><button onClick={() => open(to)}><Icon name="alert" /><span>{t}</span><Icon name="next" size={20} /></button></li>)}</ul>}
      <div className="stats">
        <button className={num('dicek') ? 'stat hot' : 'stat'} onClick={() => open('pesanan', 'dicek')}><Icon name="wallet" /><strong>{num('dicek')}</strong><span>Bukti bayar perlu dicek</span></button>
        <button className="stat" onClick={() => open('pesanan', 'baru')}><Icon name="chat" /><strong>{num('baru')}</strong><span>Belum dibayar</span></button>
        <button className="stat" onClick={() => open('pesanan', 'dibayar')}><Icon name="truck" /><strong>{num('dibayar')}</strong><span>Perlu dikirim</span></button>
        <button className="stat" onClick={() => open('produk')}><Icon name="box" /><strong>{low.length}</strong><span>Stok 5 atau kurang</span></button>
        <div className="stat wide"><Icon name="chart" /><strong>{rupiah(d.sales.reduce((s, o) => s + o.subtotal, 0))}</strong><span>Penjualan 30 hari, {d.sales.length} pesanan dibayar</span></div>
      </div>
      <section className="block">
        <div className="heading"><h2>Pesanan terbaru</h2><button className="link" onClick={() => open('pesanan')}>Lihat semua</button></div>
        {d.orders.length ? <ul className="recent">{d.orders.slice(0, 5).map((o) => (
          <li key={o.id}><div><strong>{o.customer_name}</strong><span className="muted">{waktu(o.created_at)}</span></div><b>{rupiah(o.subtotal + (o.shipping || 0))}</b><span className={`tag s-${o.status}`}>{STATUS[o.status]}</span></li>
        ))}</ul> : <p className="muted">Belum ada pesanan. Bagikan alamat toko ke calon pembeli.</p>}
      </section>
    </>
  )
}

function Orders({ preset }) {
  const notify = useNotify()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [proof, setProof] = useState(null)
  const [filter, setFilter] = useState(preset)
  useEffect(() => setFilter(preset), [preset])
  const load = useCallback(() => run(db.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(200)).then(setOrders).catch((e) => setError(e.message)), [])
  useEffect(() => {
    load()
    const id = setInterval(() => { if (!document.hidden) load() }, 30000) // pesanan baru muncul sendiri
    return () => clearInterval(id)
  }, [load])
  const save = async (id, patch, done) => {
    let ok = false
    try { await change(db.from('orders').update(patch).eq('id', id)); notify(done); ok = true } catch (e) { notify(e.message, true) }
    load()
    return ok
  }
  if (!orders) return <p className="status">{error || 'Memuat pesanan…'}</p>
  const list = orders.filter((o) => !filter || o.status === filter)
  return (
    <>
      <h1>Pesanan</h1>
      <div className="chips" role="group" aria-label="Saring status">
        {[['', 'Semua'], ...Object.entries(STATUS)].map(([k, n]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{n} <small>{k ? orders.filter((o) => o.status === k).length : orders.length}</small></button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!list.length && <div className="empty"><Icon name="box" size={56} /><p>{orders.length ? 'Tidak ada pesanan dengan status ini.' : 'Belum ada pesanan. Pesanan baru muncul di sini.'}</p></div>}
      <div className="orders">
        {list.map((o) => {
          const next = NEXT[o.status]
          return (
            <article key={o.id} className="order block">
              <div className="order-head"><div><h2>{o.customer_name}</h2><span className="muted">{o.code}, {waktu(o.created_at)}</span></div><span className={`tag s-${o.status}`}>{STATUS[o.status]}</span></div>
              <ul className="plain">{o.order_items.map((i) => <li key={i.id}><span>{i.name}{i.size && ` (${i.size})`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
                <li><span>{o.shipping == null ? 'Total, belum ongkir' : 'Total dengan ongkir'}</span><b>{rupiah(o.subtotal + (o.shipping || 0))}</b></li></ul>
              <p className="address"><Icon name="pin" size={20} /><span>{o.address}, {o.city} {o.postal_code}{o.note && <em>Catatan: {o.note}</em>}</span></p>
              {o.proof_path && <button className="proof-row" onClick={() => setProof(o)}><Icon name="image" /><span><strong>Lihat bukti bayar</strong><small>Dikirim {waktu(o.proof_at)}</small></span><Icon name="next" size={20} /></button>}
              {o.payment_note && <p className="notice"><Icon name="alert" size={20} /><span>Bukti ditolak: {o.payment_note}</span></p>}
              <div className="order-edit">
                <label>Ongkos kirim (Rp)<input type="number" min="0" inputMode="numeric" defaultValue={o.shipping ?? ''} onBlur={(e) => { const v = e.target.value === '' ? null : Math.max(0, Math.round(+e.target.value)); if (v !== o.shipping) save(o.id, { shipping: v }, 'Ongkos kirim tersimpan') }} onKeyDown={blurOnEnter} /></label>
                <label>Nomor resi<input defaultValue={o.tracking_no} onBlur={(e) => e.target.value.trim() !== o.tracking_no && save(o.id, { tracking_no: e.target.value.trim() }, 'Nomor resi tersimpan')} onKeyDown={blurOnEnter} /></label>
                <label>Status<select value={o.status} onChange={(e) => save(o.id, { status: e.target.value }, `Status diubah: ${STATUS[e.target.value]}`)}>{Object.entries(STATUS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
              </div>
              <div className="order-actions">
                <a className="button outline" target="_blank" rel="noreferrer" href={waLink(o.phone, `Halo ${o.customer_name}, terima kasih sudah memesan di Bumi Manise (${o.code}). ${o.shipping == null ? '' : `Total dengan ongkos kirim: ${rupiah(o.subtotal + o.shipping)}.`}`)}><Icon name="chat" size={20} />Chat pembeli</a>
                {o.status === 'dicek' ? <button className="button" onClick={() => setProof(o)}>Cek pembayaran</button> : next && <button className="button" onClick={() => save(o.id, { status: next[0] }, `Status diubah: ${STATUS[next[0]]}`)}>{next[1]}</button>}
              </div>
            </article>
          )
        })}
      </div>
      {proof && <Proof order={proof} onClose={() => setProof(null)} save={save} />}
    </>
  )
}

const REASONS = ['Jumlahnya tidak sesuai', 'Uang belum masuk ke rekening toko', 'Foto tidak terbaca']
function Proof({ order, onClose, save }) {
  const ref = useRef(null)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [reject, setReject] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
    // Tautan foto hanya berlaku 10 menit.
    run(db.storage.from('bukti').createSignedUrl(order.proof_path, 600)).then((d) => setUrl(d.signedUrl)).catch(() => setError('Foto bukti belum bisa dibuka. Tutup lalu coba lagi.'))
  }, [order.proof_path])
  const act = async (patch, text) => { setBusy(true); const ok = await save(order.id, patch, text); setBusy(false); if (ok) onClose() }
  return (
    <dialog ref={ref} className="proof-view" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label="Bukti bayar">
      <div className="proof-head"><div><span className="muted">{order.customer_name}, {order.code}</span><strong>{rupiah(order.subtotal + (order.shipping || 0))}</strong></div><button className="icon-button" onClick={onClose} aria-label="Tutup"><Icon name="close" /></button></div>
      <div className="proof-photo">{url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Bukti bayar dari pembeli" /></a> : <p className={error ? 'error' : 'muted'}>{error || 'Membuka foto…'}</p>}</div>
      {order.status === 'dicek' && (reject ? (
        <div className="reasons"><p>Pilih alasan yang dilihat pembeli:</p>{REASONS.map((r) => <button key={r} className="button outline" disabled={busy} onClick={() => act({ status: 'baru', payment_note: r }, 'Bukti ditolak, pembeli diminta mengirim ulang')}>{r}</button>)}<button className="link" onClick={() => setReject(false)}>Batal</button></div>
      ) : (
        <><p className="muted">Cocokkan dengan mutasi rekening atau aplikasi QRIS. Foto bukti saja bisa dipalsukan.</p>
          <div className="order-actions"><button className="button outline" disabled={busy} onClick={() => setReject(true)}>Tolak</button><button className="button" disabled={busy} onClick={() => act({ status: 'dibayar', payment_note: '' }, 'Pembayaran diterima, stok berkurang')}>Terima pembayaran</button></div></>
      ))}
    </dialog>
  )
}

const BLANK = { name: '', category: 'fashion', price: '', stock: 1, sizes: [], description: '', material: '', care: '', image_url: null, active: true, featured: false }

function Products({ onChanged }) {
  const [rows, setRows] = useState(null)
  const [edit, setEditing] = useState(null)
  const [q, setQ] = useState('')
  const notify = useNotify()
  const setEdit = (p) => { setEditing(p); window.scrollTo(0, 0) }
  const [error, setError] = useState('')
  const load = useCallback(() => run(db.from('products').select('*').order('created_at', { ascending: false }).order('name')).then(setRows).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])
  const refresh = () => { load(); onChanged() }
  if (edit) return <ProductForm initial={edit} onDone={(changed) => { setEdit(null); if (changed) refresh() }} />
  if (!rows) return <p className="status">{error || 'Memuat produk…'}</p>
  const list = rows.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
  const contoh = rows.filter(isSample)
  const remove = async (items) => {
    const what = items.length > 1 ? `${items.length} produk contoh` : items[0].name
    if (!confirm(`Hapus ${what}? Produk yang dihapus tidak bisa dikembalikan.`)) return
    try { await change(db.from('products').delete().in('id', items.map((p) => p.id))); notify(items.length > 1 ? `${items.length} produk contoh dihapus` : 'Produk dihapus') } catch (e) { notify(e.message, true) }
    refresh()
  }
  const toggle = async (p) => {
    try { await change(db.from('products').update({ active: !p.active }).eq('id', p.id)); notify(p.active ? 'Produk disembunyikan' : 'Produk ditampilkan') } catch (e) { notify(e.message, true) }
    refresh()
  }
  return (
    <>
      <div className="heading"><h1>Produk</h1><button className="button fab" onClick={() => setEdit(BLANK)}><Icon name="plus" size={20} />Tambah produk</button></div>
      <label className="search solo"><Icon name="search" size={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama produk" aria-label="Cari nama produk" /></label>
      {contoh.length > 0 && <div className="sample-note"><span>{contoh.length} produk di bawah ini hanya contoh.</span><button className="button outline small hapus" onClick={() => remove(contoh)}><Icon name="trash" size={16} />{contoh.length > 1 ? 'Hapus semua contoh' : 'Hapus contoh'}</button></div>}
      {!list.length && <p className="empty">{rows.length ? 'Tidak ada produk yang cocok.' : 'Belum ada produk. Klik Tambah produk untuk mulai.'}</p>}
      <ul className="rows block">
        {list.map((p) => (
          <li key={p.id} className={p.active ? '' : 'off'}><Picture product={p} />
            <div><strong>{p.name}</strong><span>{rupiah(p.price)}</span>
              <span className="chips-row"><span className={p.stock <= 5 ? 'tag red' : 'tag'}>Stok {p.stock}</span>{!p.active && <span className="tag grey">Disembunyikan</span>}{isSample(p) && <span className="tag gold">Contoh</span>}</span></div>
            <label className="switch"><input type="checkbox" role="switch" checked={p.active} onChange={() => toggle(p)} aria-label={`Tampilkan ${p.name} di toko`} /><span /></label>
            <div className="row-actions"><button className="button outline small" onClick={() => setEdit(p)} aria-label={`Ubah ${p.name}`}>Ubah</button><button className="button outline small hapus" onClick={() => remove([p])} aria-label={`Hapus ${p.name}`}><Icon name="trash" size={16} />Hapus</button></div>
          </li>
        ))}
      </ul>
    </>
  )
}

async function uploadPhoto(file, max = 1200) {
  const blob = await shrink(file, max)
  const path = `${crypto.randomUUID()}.jpg`
  await run(db.storage.from('produk').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }))
  return db.storage.from('produk').getPublicUrl(path).data.publicUrl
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
      const url = await uploadPhoto(file)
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
    <form className="fields block product-form" onSubmit={save}>
      <h1>{p.id ? 'Ubah produk' : 'Tambah produk'}</h1>
      <div className="photo"><Picture product={{ ...p, name: p.name || 'Foto produk' }} />
        <div className="field"><label htmlFor="foto">Foto produk</label><input id="foto" type="file" accept="image/*" onChange={upload} />
          <span className="muted">Foto terang dengan latar polos paling bagus. Tanpa foto, yang tampil logo toko.</span>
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
  ['payment_info', 'Cara bayar lain', 'Tampil di bawah QRIS, misalnya nama bank, nomor rekening, dan nama pemilik.', true],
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
  const upload = (key) => async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setBusy(true); setError('')
    try { const url = await uploadPhoto(file, 1800); setS((x) => ({ ...x, [key]: url })); notify('Foto siap. Klik Simpan info toko.') } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const save = async (e) => {
    e.preventDefault()
    setError('')
    if (s.whatsapp.trim() && !/^\d{9,15}$/.test(s.whatsapp.replace(/\D/g, ''))) {
      setError('Nomor WhatsApp harus 9 sampai 15 angka.')
      return document.getElementById('whatsapp').focus()
    }
    const zones = s.shipping_zones.map((z) => ({ name: z.name.trim(), price: Math.round(+z.price) })).filter((z) => z.name)
    if (zones.some((z) => !(z.price >= 0) || z.price > 10000000)) return setError('Periksa tarif ongkos kirim. Isi angka saja, misalnya 10000.')
    if (new Set(zones.map((z) => z.name)).size < zones.length) return setError('Ada nama wilayah yang sama. Bedakan namanya.')
    const row = { ...Object.fromEntries(SETTINGS.map(([k]) => [k, s[k].trim()])), hero_image: s.hero_image, qris_image: s.qris_image, shipping_zones: zones }
    setBusy(true)
    try { await change(db.from('store_settings').update(row).eq('id', 1)); setS((x) => ({ ...x, shipping_zones: zones })); notify('Info toko tersimpan'); onChanged() } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <form className="fields block product-form" onSubmit={save} noValidate>
      <h1>Info toko</h1>
      {SETTINGS.map(([k, n, hint, area]) => {
        const Tag = area ? 'textarea' : 'input'
        return <div key={k} className="field"><label htmlFor={k}>{n}</label><Tag id={k} rows={area ? 4 : undefined} value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />{hint && <span className="muted">{hint}</span>}</div>
      })}
      <div className="field"><label htmlFor="qris">Gambar QRIS</label>
        {s.qris_image && <img className="qris-preview" src={s.qris_image} alt="QRIS toko saat ini" />}
        <input id="qris" type="file" accept="image/*" onChange={upload('qris_image')} />
        <span className="muted">Ambil dari aplikasi QRIS Anda. Potong rapi supaya kodenya besar dan jelas.</span>
        {s.qris_image && <button type="button" className="link danger" onClick={() => setS({ ...s, qris_image: null })}>Hapus QRIS</button>}
      </div>
      <fieldset className="zones"><legend>Tarif ongkos kirim</legend>
        <p className="muted">Pembeli memilih wilayah dan langsung melihat totalnya. Di luar daftar ini, Anda yang mengisi ongkirnya per pesanan.</p>
        {s.shipping_zones.map((z, i) => {
          const put = (k) => (e) => setS({ ...s, shipping_zones: s.shipping_zones.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)) })
          return <div key={i} className="zone"><input value={z.name} onChange={put('name')} placeholder="Kota Ambon" aria-label={`Nama wilayah ${i + 1}`} /><input type="number" min="0" value={z.price} onChange={put('price')} placeholder="10000" aria-label={`Tarif wilayah ${i + 1}`} /><button type="button" className="icon-button" aria-label={`Hapus wilayah ${i + 1}`} onClick={() => setS({ ...s, shipping_zones: s.shipping_zones.filter((_, n) => n !== i) })}><Icon name="trash" size={20} /></button></div>
        })}
        <button type="button" className="button outline small" onClick={() => setS({ ...s, shipping_zones: [...s.shipping_zones, { name: '', price: '' }] })}><Icon name="plus" size={18} />Tambah wilayah</button>
      </fieldset>
      <div className="field"><label htmlFor="spanduk">Foto spanduk beranda</label>
        {s.hero_image && <img className="hero-preview" src={s.hero_image} alt="Foto spanduk saat ini" />}
        <input id="spanduk" type="file" accept="image/*" onChange={upload('hero_image')} />
        <span className="muted">Foto mendatar, bagian kiri agak kosong supaya judul terbaca. Tampil paling depan di beranda.</span>
        {s.hero_image && <button type="button" className="link danger" onClick={() => setS({ ...s, hero_image: null })}>Hapus foto spanduk</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? 'Menunggu…' : 'Simpan info toko'}</button>
    </form>
  )
}
