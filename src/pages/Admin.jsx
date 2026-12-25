import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { db } from '../lib/db'
import { idleTooLong, markAdmin, signOut, touch } from '../lib/auth'
import mark from '../assets/mark.webp'
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from '../lib/api'
import { CATEGORIES, rupiah, STATUS, waLink } from '../lib/util'
import { Picture, photosOf } from '../components/Picture'
import Customers from './Customers'
import Finance from './Finance'
import Login from './Login'
import Icon from '../components/Icon'
import { shrink } from '../lib/photo'
import samples from '../lib/contoh.json'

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

const TABS = ['ringkasan', 'pesanan', 'produk', 'keuangan', 'pelanggan', 'toko']
export default function Admin({ section, google, onChanged }) {
  const [who, setWho] = useState('loading') // loading | out | denied | error | admin
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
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
      if (data && idleTooLong()) { setNote('Anda keluar otomatis karena lama tidak aktif. Silakan masuk lagi.'); await signOut(); return setWho('out') }
      if (data) { touch(); setNote('') }
      markAdmin(session.user.id, !!data)
      setWho(data ? 'admin' : 'denied')
    }
    db.auth.getSession().then(({ data }) => check(data.session))
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => check(s), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Setiap sentuhan memperpanjang waktu. Satu jam tanpa kegiatan, admin keluar sendiri.
  useEffect(() => {
    if (who !== 'admin') return
    let last = 0
    const act = () => { if (Date.now() - last > 15000 && !idleTooLong()) { last = Date.now(); touch() } }
    const id = setInterval(async () => { if (idleTooLong()) { setNote('Anda keluar otomatis karena lama tidak aktif. Silakan masuk lagi.'); await signOut(); setWho('out') } }, 20000)
    addEventListener('pointerdown', act); addEventListener('keydown', act)
    return () => { clearInterval(id); removeEventListener('pointerdown', act); removeEventListener('keydown', act) }
  }, [who])
  const leave = async () => { await signOut(); markAdmin(null); setWho('out') }
  if (who === 'out') return <Login db={db} google={google} note={note} />
  return (
    <Notify.Provider value={notify}>
    <div className={who === 'admin' ? 'admin in' : 'admin'}>
      <header className="header"><div className="wrap header-row">
        <a className="brand" href="#/"><img src={mark} alt="" width="42" height="50" /><span>Admin<br />toko</span></a>
        {who === 'admin' && (
          <nav className="tabs" aria-label="Bagian admin">
            {[['ringkasan', 'Ringkasan', 'chart'], ['pesanan', 'Pesanan', 'box'], ['produk', 'Produk', 'grid'], ['keuangan', 'Keuangan', 'wallet'], ['pelanggan', 'Pelanggan', 'user'], ['toko', 'Info toko', 'store']].map(([id, n, icon]) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}><i><Icon name={icon} /></i>{n}</button>
            ))}
          </nav>
        )}
 <span className="grow" />
        <a className="button soft small to-store" href="#/"><Icon name="back" size={18} />Kembali ke toko</a>
        {(who === 'admin' || who === 'denied') && <button className="button outline small" onClick={leave}>Keluar</button>}
      </div></header>
      <main className="wrap section first">
        {who === 'loading' && <p className="status">Memeriksa akun…</p>}
        {who === 'demo' && <div className="empty"><Icon name="store" size={48} /><h1>Ini hanya pratinjau</h1><p>Untuk masuk dan mengelola produk, buka toko Anda yang sebenarnya.</p><a className="button" href="https://bumi-manise.pages.dev/#/admin" target="_blank" rel="noreferrer">Buka admin toko</a></div>}
        {who === 'error' && <div className="empty"><h1>Belum bisa memeriksa akun</h1><p>Periksa internet lalu muat ulang halaman ini.</p><button className="button" onClick={() => location.reload()}>Muat ulang</button></div>}
        {who === 'denied' && <div className="empty"><Icon name="lock" size={48} /><h1>Halaman ini khusus pengelola toko</h1><p>Anda sedang masuk sebagai {email}, dan akun ini bukan pengelola.</p><button className="button" onClick={leave}>Masuk dengan akun pengelola</button><a className="link" href="#/">Kembali belanja</a></div>}
        {who === 'admin' && tab === 'ringkasan' && <Dashboard open={open} />}
        {who === 'admin' && tab === 'pesanan' && <Orders preset={preset} />}
        {who === 'admin' && tab === 'produk' && <Products onChanged={onChanged} />}
        {who === 'admin' && tab === 'keuangan' && <Finance kit={{ db, run, change, notify, uploadPhoto, onChanged, open, preset }} />}
        {who === 'admin' && tab === 'pelanggan' && <Customers kit={{ db, run, notify, open }} />}
        {who === 'admin' && tab === 'toko' && <Settings onChanged={onChanged} />}
      </main>
      <div className="toast-area" role="status" aria-live="polite">
        {toast && <p key={toast.id} className={toast.bad ? 'toast bad' : 'toast'}><Icon name={toast.bad ? 'close' : 'check'} size={20} />{toast.text}</p>}
      </div>
    </div>
    </Notify.Provider>
  )
}

const blurOnEnter = (e) => { if (e.key === 'Enter') e.currentTarget.blur() }

const STEPS = ['baru', 'dicek', 'dibayar', 'dikirim', 'selesai']
const STEP_NAMES = ['Dipesan', 'Dicek', 'Dibayar', 'Dikirim', 'Selesai']
const total = (o) => o.subtotal + (o.shipping || 0)
// Kekurangan muncul kalau ongkir baru diisi setelah pembeli membayar harga barang.
const short = (o) => (['dibayar', 'dikirim', 'selesai'].includes(o.status) ? Math.max(0, total(o) - (o.paid_amount || 0)) : 0)
const waktu = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const isSample = (p) => samples.some((c) => c.slug === p.slug && c.name === p.name && p.image_url === c.image_url)

function Dashboard({ open }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const since = new Date(Date.now() - 30 * 864e5).toISOString()
    Promise.all([
      run(db.from('orders').select('id, code, customer_name, status, subtotal, shipping, paid_amount, paid_at, created_at').order('created_at', { ascending: false }).limit(1000)),
      run(db.from('products').select('*').order('stock')),
      run(db.from('store_settings').select('*').eq('id', 1).single()),
    ]).then(([orders, products, shop]) => setD({ orders, products, shop, sales: orders.filter((o) => o.paid_at && new Date(o.paid_at) > new Date(since) && o.status !== 'batal') })).catch((e) => setError(e.message))
  }, [])
  if (!d) return error ? <p className="error status" role="alert">{error}</p> : <p className="status">Memuat ringkasan…</p>
  const num = (s) => d.orders.filter((o) => o.status === s).length
  const low = d.products.filter((p) => p.active && p.stock <= 5)
  const sample = d.products.filter((p) => p.active && isSample(p)).length
  const todo = [
    !d.shop.whatsapp && ['Isi nomor WhatsApp supaya pembeli bisa menghubungi Anda', 'toko'],
    !d.shop.qris_image && !d.shop.payment_accounts.length && ['Isi nomor rekening atau QRIS supaya pembeli tahu harus membayar ke mana', 'keuangan', 'atur'],
    !d.shop.shipping_zones.length && ['Isi tarif ongkos kirim supaya total langsung terhitung', 'keuangan', 'atur'],
    !d.shop.require_login && ['Wajibkan login Google supaya pesanan iseng berkurang', 'toko'],
    sample > 0 && [`${sample} produk contoh masih dijual. Ganti dengan produk asli.`, 'produk'],
  ].filter(Boolean)
  return (
    <>
      <h1>Ringkasan</h1>
      {todo.length > 0 && <ul className="todo">{todo.map(([t, to, part]) => <li key={t}><button onClick={() => open(to, part)}><Icon name="alert" /><span>{t}</span><Icon name="next" size={20} /></button></li>)}</ul>}
      <div className="stats">
        <button className={num('dicek') ? 'stat hot' : 'stat'} onClick={() => open('pesanan', 'dicek')}><Icon name="wallet" /><strong>{num('dicek')}</strong><span>Bukti bayar perlu dicek</span></button>
        <button className="stat" onClick={() => open('pesanan', 'baru')}><Icon name="chat" /><strong>{num('baru')}</strong><span>Belum dibayar</span></button>
        <button className="stat" onClick={() => open('pesanan', 'dibayar')}><Icon name="truck" /><strong>{num('dibayar')}</strong><span>Perlu dikirim</span></button>
        <button className="stat" onClick={() => open('produk')}><Icon name="box" /><strong>{low.length}</strong><span>Stok 5 atau kurang</span></button>
        <button className="stat wide" onClick={() => open('keuangan')}><Icon name="chart" /><strong>{rupiah(d.sales.reduce((s, o) => s + o.paid_amount, 0))}</strong><span>Uang masuk 30 hari, {d.sales.length} pesanan dibayar</span></button>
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
  const [refuse, setRefuse] = useState(null)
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
  const remove = async (o) => {
    if (!confirm(`Hapus pesanan ${o.code} dari ${o.customer_name}? Pesanan dan foto buktinya hilang selamanya.${o.paid_amount > 0 ? ` Catatan pembayaran ${rupiah(o.paid_amount)} juga hilang dari Keuangan.` : ''}`)) return
    try {
      await change(db.from('orders').delete().eq('id', o.id))
      let left = false
      if (o.proof_at || o.proof_path) {
        try {
          const files = await run(db.storage.from('bukti').list(o.code))
          if (files.length) await run(db.storage.from('bukti').remove(files.map((f) => `${o.code}/${f.name}`)))
        } catch { left = true }
      }
      notify(left ? 'Pesanan dihapus, tetapi foto buktinya belum. Hapus lewat Supabase, menu Storage.' : 'Pesanan dihapus', left)
    } catch (e) { notify(e.message, true) }
    load()
  }
  if (!orders) return <p className="status">{error || 'Memuat pesanan…'}</p>
  const person = filter.startsWith('akun:') ? filter.slice(5) : ''
  const list = orders.filter((o) => !filter || (filter === 'kurang' ? short(o) > 0 : person ? o.user_id === person : o.status === filter))
  return (
    <>
      <h1>Pesanan</h1>
      <div className="chips" role="group" aria-label="Saring status">
        {[['', 'Semua'], ...Object.entries(STATUS), ...(filter === 'kurang' || orders.some((o) => short(o) > 0) ? [['kurang', 'Ongkir belum lunas']] : [])].map(([k, n]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{n} <small>{k === 'kurang' ? orders.filter((o) => short(o) > 0).length : k ? orders.filter((o) => o.status === k).length : orders.length}</small></button>
        ))}
      </div>
      {person && <div className="sample-note"><span>Hanya pesanan dari {list[0]?.buyer_email || 'akun ini'}</span><button className="button outline small" onClick={() => setFilter('')}>Tampilkan semua</button></div>}
      {error && <p className="error" role="alert">{error}</p>}
      {!list.length && <div className="empty"><Icon name="box" size={56} /><p>{orders.length ? 'Tidak ada pesanan dengan status ini.' : 'Belum ada pesanan. Pesanan baru muncul di sini.'}</p></div>}
      <div className="orders">
        {list.map((o) => <OrderCard key={o.id} o={o} save={save} check={() => setProof(o)} refuse={() => setRefuse(o)} remove={() => remove(o)} />)}
      </div>
      {refuse && <Refuse order={refuse} onClose={() => setRefuse(null)} save={save} />}
      {proof && <Proof order={proof} onClose={() => setProof(null)} save={save} next={() => { setProof(null); if (filter) setFilter('dibayar') }} />}
    </>
  )
}

function OrderCard({ o, save, check, refuse, remove }) {
  const [resi, setResi] = useState(o.tracking_no)
  useEffect(() => setResi(o.tracking_no), [o.tracking_no])
  const at = STEPS.indexOf(o.status)
  const less = short(o)
  const hello = `Halo ${o.customer_name}, ini Bumi Manise soal pesanan ${o.code}.`
  const bill = o.shipping == null ? `Harga barang ${rupiah(o.subtotal)}, ongkos kirim menyusul.` : `Total dengan ongkos kirim ${rupiah(total(o))}.`
  const chat = {
    baru: ['Ingatkan pembeli', `${hello} ${bill} Nomor pembayaran dan tempat mengirim bukti ada di halaman pesanan Anda.`],
    dibayar: ['Kabari pembeli', `${hello} Pembayaran ${rupiah(o.paid_amount)} sudah kami terima. Pesanan sedang disiapkan.${less ? ` Ongkos kirim yang belum dibayar ${rupiah(less)}.` : ''}`],
    batal: ['Kabari pembeli', `${hello} Mohon maaf, pesanan ini dibatalkan.${o.cancel_reason ? ` Alasannya: ${o.cancel_reason}.` : ''}${o.paid_amount > 0 ? ` Pembayaran ${rupiah(o.paid_amount)} akan kami kembalikan. Boleh kirim nomor rekening Anda?` : ''}`],
    dikirim: ['Kabari pembeli', `${hello} Paket sudah dikirim.${o.tracking_no ? ` Nomor resi: ${o.tracking_no}.` : ''}`],
  }[o.status] || ['Chat pembeli', hello]
  const saveShip = (e) => { const v = e.target.value === '' ? null : Math.max(0, Math.round(+e.target.value)); if (v !== o.shipping) save(o.id, { shipping: v }, 'Ongkos kirim tersimpan') }
  return (
    <article className="order block">
      <div className="order-head"><div><h2>{o.customer_name}</h2><span className="muted">{o.code}, {waktu(o.created_at)}</span></div><span className={`tag s-${o.status}`}>{STATUS[o.status]}</span></div>
      {at >= 0 && <ol className="track" aria-label="Tahap pesanan">{STEP_NAMES.map((n, i) => <li key={n} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{n}</li>)}</ol>}
      <ul className="plain">{o.order_items.map((i) => <li key={i.id}><span>{i.name}{i.size && ` (${i.size})`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
        <li><span>Ongkos kirim</span><b>{o.shipping == null ? 'Belum diisi' : rupiah(o.shipping)}</b></li>
        <li className="sum"><span>Total</span><b>{rupiah(total(o))}</b></li>
        {o.paid_at && <li className="paid"><span>Sudah dibayar{o.pay_method && ` ke ${o.pay_method}`}</span><b>{rupiah(o.paid_amount)}</b></li>}</ul>
      {less > 0 && <div className="hint"><Icon name="alert" size={20} /><span>Ongkir belum dibayar {rupiah(less)}</span><button className="button outline small" onClick={() => save(o.id, { paid_amount: total(o) }, 'Kekurangan dicatat lunas')}>Catat lunas</button></div>}
      {o.status === 'batal' && o.cancel_reason && <p className="muted">Alasan ditolak: {o.cancel_reason}</p>}
      {o.status === 'batal' && o.paid_amount > 0 && <p className="notice"><Icon name="alert" size={20} /><span>Pembeli sudah membayar {rupiah(o.paid_amount)}. Pastikan uangnya dikembalikan.</span></p>}
      <p className="address"><Icon name="pin" size={20} /><span>{o.address}, {o.city} {o.postal_code}{o.note && <em>Catatan: {o.note}</em>}</span></p>
      <p className={o.buyer_email ? 'buyer ok' : 'buyer'}><Icon name={o.buyer_email ? 'check' : 'alert'} size={18} /><span>{o.buyer_email ? `Akun Google: ${o.buyer_email}` : 'Memesan tanpa akun Google'}</span></p>
      {o.payment_note && o.status === 'baru' && <p className="notice"><Icon name="alert" size={20} /><span>Bukti ditolak: {o.payment_note}. Menunggu bukti baru.</span></p>}
      {o.proof_path && <button className="proof-row" onClick={check}><Icon name="image" /><span><strong>Lihat bukti bayar</strong><small>Dikirim {waktu(o.proof_at)}</small></span><Icon name="next" size={20} /></button>}
      {['baru', 'dibayar'].includes(o.status) && <div className="order-edit">
        <label>Ongkos kirim (Rp)<input type="number" min="0" inputMode="numeric" key={o.shipping} defaultValue={o.shipping ?? ''} onBlur={saveShip} onKeyDown={blurOnEnter} /></label>
        {o.status === 'dibayar' && <label>Nomor resi<input value={resi} onChange={(e) => setResi(e.target.value)} /></label>}
      </div>}
      {o.status === 'dikirim' && <div className="order-edit one"><label>Nomor resi<input value={resi} onChange={(e) => setResi(e.target.value)} onBlur={() => resi.trim() !== o.tracking_no && save(o.id, { tracking_no: resi.trim() }, 'Nomor resi tersimpan')} onKeyDown={blurOnEnter} /></label></div>}
      <div className="order-actions">
        <a className="button outline" target="_blank" rel="noreferrer" href={waLink(o.phone, chat[1])}><Icon name="chat" size={20} />{chat[0]}</a>
        {o.status === 'baru' && <button className="button soft" onClick={check}>Catat sudah dibayar</button>}
        {o.status === 'dicek' && <button className="button" onClick={check}>Cek pembayaran</button>}
        {o.status === 'dibayar' && <button className="button" onClick={() => save(o.id, { status: 'dikirim', tracking_no: resi.trim() }, 'Pesanan ditandai dikirim')}><Icon name="truck" size={20} />Kirim pesanan</button>}
        {o.status === 'dikirim' && <button className="button" onClick={() => save(o.id, { status: 'selesai' }, 'Pesanan selesai')}><Icon name="check" size={20} />Tandai selesai</button>}
      </div>
      <details className="more"><summary>Ubah status manual</summary>
        <div className="manual"><select aria-label="Status" value={o.status} onChange={(e) => (e.target.value === 'batal' ? refuse() : save(o.id, { status: e.target.value, cancel_reason: '' }, `Status diubah: ${STATUS[e.target.value]}`))}>{Object.entries(STATUS).filter(([k]) => k !== 'dicek' || o.proof_path).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
</div>
      </details>
      <div className="order-foot">
        {o.status !== 'batal' && o.status !== 'selesai' && <button className="button outline small hapus" onClick={refuse}><Icon name="close" size={16} />{o.paid_at ? 'Batalkan pesanan' : 'Tolak pesanan'}</button>}
        {['baru', 'batal'].includes(o.status) && <button className="button outline small hapus" onClick={remove}><Icon name="trash" size={16} />Hapus</button>}
      </div>
    </article>
  )
}

const NO = ['Stok habis', 'Alamat tidak bisa dijangkau', 'Data pemesan tidak jelas', 'Pembayaran tidak diterima']
function Refuse({ order: o, onClose, save }) {
  const ref = useRef(null)
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!ref.current.open) ref.current.showModal() }, [])
  const name = o.paid_at ? 'Batalkan pesanan' : 'Tolak pesanan'
  const go = async (e) => { e.preventDefault(); setBusy(true); const ok = await save(o.id, { status: 'batal', cancel_reason: why.trim() }, o.paid_at ? 'Pesanan dibatalkan' : 'Pesanan ditolak'); setBusy(false); if (ok) onClose() }
  return (
    <dialog ref={ref} className="proof-view" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={name}>
      <form className="stack" onSubmit={go}>
        <div className="proof-head"><div><span className="muted">{o.customer_name}, {o.code}</span><h2>{name}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Tutup"><Icon name="close" /></button></div>
        {o.paid_at && <p className="notice"><Icon name="alert" size={20} /><span>Pembeli sudah membayar {rupiah(o.paid_amount)}. Uangnya perlu Anda kembalikan sendiri. Stok kembali otomatis.</span></p>}
        {!o.paid_at && o.status === 'dicek' && <p className="notice"><Icon name="alert" size={20} /><span>Pembeli sudah mengirim bukti bayar. Pastikan dulu apakah uangnya masuk.</span></p>}
        <div className="chips-row">{NO.map((r) => <button type="button" key={r} className="button outline small" aria-pressed={why === r} onClick={() => setWhy(r)}>{r}</button>)}</div>
        <div className="field"><label htmlFor="alasan">Alasan yang dilihat pembeli</label><input id="alasan" required maxLength="200" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Pilih di atas atau tulis sendiri" /></div>
        <div className="order-actions"><button type="button" className="button outline" onClick={onClose}>Kembali</button><button className="button danger-fill" disabled={busy || !why.trim()}>{name}</button></div>
      </form>
    </dialog>
  )
}

const REASONS = ['Jumlahnya tidak sesuai', 'Uang belum masuk ke rekening toko', 'Foto tidak terbaca']
// Admin mengetik jumlah yang benar-benar masuk. Tombol setuju baru terbuka kalau jumlahnya cukup.
function Proof({ order: o, onClose, save, next }) {
  const ref = useRef(null)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [reject, setReject] = useState(false)
  const [busy, setBusy] = useState(false)
  const [money, setMoney] = useState('')
  const [done, setDone] = useState(false)
  const open = o.status === 'dicek' || o.status === 'baru'
  const photo = o.proof_path && o.status !== 'baru'
  const due = o.status === 'dicek' ? o.proof_amount ?? total(o) : total(o)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
    // Tautan foto hanya berlaku 10 menit.
    if (o.proof_path) run(db.storage.from('bukti').createSignedUrl(o.proof_path, 600)).then((d) => setUrl(d.signedUrl)).catch(() => setError('Foto bukti belum bisa dibuka. Tutup lalu coba lagi.'))
  }, [o.proof_path])
  const act = async (patch, text) => { setBusy(true); const ok = await save(o.id, patch, text); setBusy(false); return ok }
  const got = +money.replace(/\D/g, '')
  const gap = got - due
  const enough = money !== '' && gap >= 0
  const approve = async () => { if (await act({ status: 'dibayar', payment_note: '', paid_amount: got }, 'Pembayaran disetujui, stok berkurang')) setDone(true) }
  return (
    <dialog ref={ref} className="proof-view" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label="Cek pembayaran">
      <div className="proof-head"><div><span className="muted">{o.customer_name}, {o.code}</span><h2>{done ? 'Pembayaran disetujui' : photo ? 'Cek pembayaran' : 'Catat pembayaran'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Tutup"><Icon name="close" /></button></div>
      {done ? (
        <div className="pay-wait"><svg className="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /><path d="M20 33l8.500 8.500L45 24" /></svg>
          <p>{rupiah(got)} masuk ke catatan keuangan. Berikutnya, siapkan barang, isi nomor resi, lalu klik Kirim pesanan.</p>
          <a className="button outline" target="_blank" rel="noreferrer" href={waLink(o.phone, `Halo ${o.customer_name}, pembayaran ${rupiah(got)} untuk pesanan ${o.code} sudah kami terima. Pesanan sedang disiapkan.`)}><Icon name="chat" size={20} />Kabari pembeli</a>
          <button className="button" onClick={next}>Lanjut ke pesanan</button></div>
      ) : <>
        {o.proof_path && <div className="proof-photo">{url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Bukti bayar dari pembeli" /></a> : <p className={error ? 'error' : 'muted'}>{error || 'Membuka foto…'}</p>}</div>}
        <ul className="plain">{o.order_items.map((i) => <li key={i.id}><span>{i.name}{i.size && ` (${i.size})`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
          <li><span>Ongkos kirim</span><b>{due === o.subtotal && o.shipping !== 0 ? 'Belum termasuk' : rupiah(due - o.subtotal)}</b></li>
          <li className="sum"><span>Harus dibayar</span><b>{rupiah(due)}</b></li></ul>
        {open && (reject ? (
          <div className="reasons"><p>Pilih alasan yang dilihat pembeli:</p>{REASONS.map((r) => <button key={r} className="button outline" disabled={busy} onClick={async () => { if (await act({ status: 'baru', payment_note: r }, 'Bukti ditolak, pembeli diminta mengirim ulang')) onClose() }}>{r}</button>)}<button className="link" onClick={() => setReject(false)}>Batal</button></div>
        ) : <>
          <div className="field"><label htmlFor="uang">Jumlah uang yang masuk</label><input id="uang" inputMode="numeric" autoComplete="off" value={money} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 10); setMoney(d && rupiah(+d)) }} placeholder="Ketik sesuai mutasi rekening" aria-describedby="cocok" />
            <p id="cocok" className={`match${money === '' ? '' : gap === 0 ? ' yes' : gap > 0 ? ' more-than' : ' no'}`} role="status">{money === '' ? 'Lihat mutasi rekening atau aplikasi QRIS Anda. Foto bukti saja bisa dipalsukan.' : gap === 0 ? 'Cocok dengan pesanan.' : gap > 0 ? `Lebih ${rupiah(gap)} dari pesanan.` : `Kurang ${rupiah(-gap)} dari pesanan.`}</p></div>
          <div className="order-actions">{o.status === 'dicek' && <button className={gap < 0 && money ? 'button danger-fill' : 'button outline'} disabled={busy} onClick={() => setReject(true)}>Tolak bukti</button>}<button className="button" disabled={busy || !enough} onClick={approve}>Setujui dan proses</button></div>
        </>)}
      </>}
    </dialog>
  )
}

const BLANK = { name: '', category: 'fashion', price: '', stock: 1, sizes: [], description: '', material: '', care: '', image_url: null, images: [], active: true, featured: false }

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
              <span className="chips-row"><span className={p.stock <= 5 ? 'tag red' : 'tag'}>Stok {p.stock}</span>{!p.active && <span className="tag grey">Disembunyikan</span>}{p.images?.length > 1 && <span className="tag grey">{p.images.length} foto</span>}{isSample(p) && <span className="tag gold">Contoh</span>}</span></div>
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

const MAX_PHOTOS = 8
function ProductForm({ initial, onDone }) {
  const notify = useNotify()
  const [loading, setLoading] = useState('')
  const [p, setP] = useState({ ...initial, images: photosOf(initial), sizes: initial.sizes.join(', ') })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const upload = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    const room = MAX_PHOTOS - p.images.length
    setBusy(true); setError('')
    let ok = 0, bad = ''
    for (const file of files.slice(0, room)) {
      setLoading(`Mengunggah foto ${ok + 1} dari ${Math.min(files.length, room)}…`)
      try { const url = await uploadPhoto(file); ok++; setP((x) => ({ ...x, images: [...x.images, url] })) } catch (err) { bad = `${file.name}: ${err.message}` }
    }
    setLoading('')
    if (ok) notify(`${ok} foto siap. Klik Simpan produk.`)
    if (bad) setError(bad)
    else if (files.length > room) setError(`Paling banyak ${MAX_PHOTOS} foto per produk. Sisanya tidak diunggah.`)
    setBusy(false)
  }
  const first = (i) => setP({ ...p, images: [p.images[i], ...p.images.filter((_, n) => n !== i)] })
  const drop = (i) => setP({ ...p, images: p.images.filter((_, n) => n !== i) })
  const save = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const { id, created_at, ...rest } = p
    const row = { ...rest, image_url: p.images[0] || null, price: Math.round(+p.price), stock: Math.round(+p.stock), sizes: [...new Set(p.sizes.split(',').map((s) => s.trim()).filter(Boolean))] }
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
      <fieldset className="photos"><legend>Foto produk <small>{p.images.length} dari {MAX_PHOTOS}</small></legend>
        <ul>{p.images.map((url, i) => (
          <li key={url}><img src={url} alt={`Foto ${i + 1}`} />{i === 0 ? <b>Utama</b> : <button type="button" className="as-main" onClick={() => first(i)}>Jadikan utama</button>}<button type="button" className="drop" onClick={() => drop(i)} aria-label={`Hapus foto ${i + 1}`}><Icon name="close" size={16} /></button></li>
        ))}
          {p.images.length < MAX_PHOTOS && <li><label className="add-photo"><input id="foto" type="file" accept="image/*" multiple onChange={upload} disabled={busy} /><Icon name="plus" /><span>Tambah foto</span></label></li>}</ul>
        <p className="muted" role="status">{loading || 'Bisa pilih beberapa foto sekaligus: depan, belakang, detail bahan, saat dipakai. Foto utama tampil di daftar produk.'}</p>
      </fieldset>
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
  ['announcement', 'Pengumuman', 'Baris kecil di paling atas toko. Kosongkan jika tidak perlu.'],
  ['address', 'Alamat toko', ''],
  ['instagram', 'Instagram', 'Nama akun saja, tanpa tautan.'],
]
// Tombolnya hanya mau menyala kalau Google sudah dipasang di Supabase, supaya pembeli tidak terkunci.
function GoogleSwitch({ on, onSaved }) {
  const notify = useNotify()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const flip = async () => {
    setBusy(true); setError('')
    try {
      if (!on) {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } }).catch(() => null)
        if (!res?.ok) throw new Error('Belum bisa memeriksa Google. Coba lagi sebentar lagi.')
        if (!(await res.json()).external?.google) throw new Error('Google belum dipasang di Supabase. Ikuti bagian “Login Google” di PANDUAN.md, lalu nyalakan lagi.')
      }
      await change(db.from('store_settings').update({ require_login: !on }).eq('id', 1))
      notify(on ? 'Pembeli bisa memesan tanpa masuk' : 'Pembeli wajib masuk dengan Google'); onSaved(!on)
    } catch (e) { setError(e.message) }
    setBusy(false)
  }
  return (
    <section className="block safety"><Icon name="lock" /><div><h2>Pembeli wajib masuk dengan Google</h2><p className="muted">Produk tetap bisa dilihat siapa saja. Saat mau memesan, pembeli masuk dengan akun Google dan emailnya tercatat di pesanan.</p>{error && <p className="error" role="alert">{error}</p>}</div>
      <label className="switch"><input type="checkbox" role="switch" checked={on} disabled={busy} onChange={flip} aria-label="Pembeli wajib masuk dengan Google" /><span /></label></section>
  )
}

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
    const row = { ...Object.fromEntries(SETTINGS.map(([k]) => [k, s[k].trim()])), hero_image: s.hero_image }
    setBusy(true)
    try { await change(db.from('store_settings').update(row).eq('id', 1)); notify('Info toko tersimpan'); onChanged() } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <><GoogleSwitch on={s.require_login} onSaved={(v) => { setS((x) => ({ ...x, require_login: v })); onChanged() }} />
    <form className="fields block product-form" onSubmit={save} noValidate>
      <h1>Info toko</h1>
      <p className="muted">Rekening, QRIS, dan ongkos kirim ada di menu Keuangan.</p>
      {SETTINGS.map(([k, n, hint, area]) => {
        const Tag = area ? 'textarea' : 'input'
        return <div key={k} className="field"><label htmlFor={k}>{n}</label><Tag id={k} rows={area ? 4 : undefined} value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />{hint && <span className="muted">{hint}</span>}</div>
      })}
      <div className="field"><label htmlFor="spanduk">Foto spanduk beranda</label>
        {s.hero_image && <img className="hero-preview" src={s.hero_image} alt="Foto spanduk saat ini" />}
        <input id="spanduk" type="file" accept="image/*" onChange={upload('hero_image')} />
        <span className="muted">Foto mendatar, bagian kiri agak kosong supaya judul terbaca. Tampil paling depan di beranda.</span>
        {s.hero_image && <button type="button" className="link danger" onClick={() => setS({ ...s, hero_image: null })}>Hapus foto spanduk</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? 'Menunggu…' : 'Simpan info toko'}</button>
    </form></>
  )
}
