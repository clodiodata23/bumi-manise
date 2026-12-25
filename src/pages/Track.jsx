import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../App'
import Icon from '../components/Icon'
import Payment, { Remaining } from '../components/Payment'
import { Picture } from '../components/Picture'
import { trackOrder } from '../lib/api'
import { go, remember, rupiah, STATUS, useStored, waLink } from '../lib/util'

const FLOW = [['baru', 'Pesanan dibuat', 'Menunggu pembayaran Anda'], ['dicek', 'Pembayaran dicek', 'Penjual mencocokkan bukti bayar'], ['dibayar', 'Pesanan disiapkan', 'Pembayaran sudah diterima'], ['dikirim', 'Dalam pengiriman', 'Paket sedang menuju alamat Anda'], ['selesai', 'Selesai', 'Pesanan sudah diterima']]
const tanggal = (d) => new Date(d).toLocaleDateString('id-ID', { dateStyle: 'medium' })
const HEAD = { baru: 'Selesaikan pembayaran', dicek: 'Pembayaran sedang dicek', dibayar: 'Pesanan sedang disiapkan', dikirim: 'Pesanan sedang dikirim', selesai: 'Pesanan selesai', batal: 'Pesanan dibatalkan' }
const isOpen = (s) => !['selesai', 'batal'].includes(s)

export default function Track({ query }) {
  const code = query.get('kode')
  const [history, setHistory] = useStored('bm-pesanan', [])
  const known = history.find((h) => h.code === code)
  return code && known ? <Detail code={code} phone={known.phone} /> : <List history={history} setHistory={setHistory} code={code || ''} />
}

function List({ history, setHistory, code: start }) {
  const { products, add, openCart } = useStore()
  const [status, setStatus] = useState({})
  const [code, setCode] = useState(start)
  const [phone, setPhone] = useState('')
  const [state, setState] = useState({})
  useEffect(() => {
    let on = true
    history.slice(0, 10).forEach((h) => trackOrder(h.code, h.phone).then((o) => { if (on) setStatus((s) => ({ ...s, [h.code]: o || { status: 'hilang' } })) }).catch(() => {}))
    return () => { on = false }
  }, [history])
  const search = async (e) => {
    e.preventDefault()
    setState({ busy: true })
    try {
      const o = await trackOrder(code, phone)
      if (!o) return setState({ error: 'Pesanan tidak ditemukan. Periksa lagi kode dan nomor WhatsApp yang dipakai saat memesan.' })
      const found = { code: o.code, phone, total: o.subtotal + (o.shipping || 0), at: +new Date(o.created_at), items: o.items.map((i) => ({ name: i.name, size: i.size, qty: i.qty })) }
      remember(found) // langsung tersimpan sebelum halaman berpindah
      setHistory([found, ...history.filter((h) => h.code !== o.code)])
      go(`/cek-pesanan?kode=${o.code}`)
    } catch (err) { setState({ error: err.message }) }
  }
  const again = (h) => {
    const found = (h.items || []).map((i) => [products.find((p) => p.id === i.id || p.name === i.name), i]).filter(([p, i]) => p && p.stock > 0 && (!p.sizes.length || p.sizes.includes(i.size)))
    if (!found.length) return setState({ error: 'Produk di pesanan itu sudah habis atau tidak dijual lagi.' })
    found.forEach(([p, i]) => add(p, i.size, i.qty, false))
    openCart()
  }
  const label = (h) => (h.items?.length ? `${h.items[0].name}${h.items.length > 1 ? ` dan ${h.items.length - 1} lainnya` : ''}` : h.code)
  const photo = (h) => products.find((p) => h.items?.some((i) => p.id === i.id || p.name === i.name)) || { name: '' }
  const st = (h) => status[h.code]?.status
  const live = history.filter((h) => !st(h) || (st(h) !== 'hilang' && isOpen(st(h))))
  const past = history.filter((h) => st(h) && (st(h) === 'hilang' || !isOpen(st(h))))
  const total = (h) => rupiah(status[h.code]?.subtotal ? status[h.code].subtotal + (status[h.code].shipping || 0) : h.total)
  return (
    <div className="wrap section orders-page">
      <div><h1>Pesanan</h1><p className="muted">Pantau, bayar, atau pesan lagi.</p></div>
      {live.map((h) => (
        <a key={h.code} className="active-order" href={`#/cek-pesanan?kode=${h.code}`}><Picture product={photo(h)} /><span><small>{st(h) ? STATUS[st(h)] : 'Memuat status…'}</small><strong>{label(h)}</strong><em>{total(h)}</em></span><Icon name="next" /></a>
      ))}
      {past.length > 0 && <section aria-labelledby="lalu"><h2 id="lalu">Pesanan sebelumnya</h2><ul className="row-list">{past.map((h) => (
        <li key={h.code} className="row-item"><a href={`#/cek-pesanan?kode=${h.code}`}><Picture product={photo(h)} /><span><strong>{label(h)}</strong><small>{st(h) === 'hilang' ? 'Data tidak ditemukan' : STATUS[st(h)]}, {tanggal(h.at)}</small><b>{total(h)}</b></span></a>
          {h.items?.length > 0 && <button className="button soft small" onClick={() => again(h)}>Pesan lagi</button>}</li>
      ))}</ul></section>}
      {!history.length && <div className="empty slim"><Icon name="box" size={48} /><p>Belum ada pesanan di perangkat ini.</p><a className="button" href="#/produk">Mulai belanja</a></div>}
      <details className="block finder" open={!history.length || !!start || !!state.error}>
        <summary>Cari pesanan dengan kode</summary>
        <form onSubmit={search} className="fields">
          <div className="field"><label htmlFor="kode">Kode pesanan</label><input id="kode" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="BM-" autoCapitalize="characters" autoComplete="off" /></div>
          <div className="field"><label htmlFor="hp">Nomor WhatsApp</label><input id="hp" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
          {state.error && <p className="error" role="alert">{state.error}</p>}
          <button className="button" disabled={state.busy}>{state.busy ? 'Mencari…' : 'Cek pesanan'}</button>
        </form>
      </details>
    </div>
  )
}

function Detail({ code, phone }) {
  const { settings } = useStore()
  const wa = waLink(settings.whatsapp, `Halo Bumi Manise, saya mau bertanya soal pesanan ${code} yang dibatalkan.`)
  const [state, setState] = useState({})
  const load = useCallback(async (quiet) => {
    try {
      const order = await trackOrder(code, phone)
      setState(order ? { order } : { error: 'Pesanan ini tidak ditemukan lagi.' })
    } catch (err) { if (!quiet) setState({ error: err.message }) }
  }, [code, phone])
  useEffect(() => { load() }, [load])
  const o = state.order
  const open = o && isOpen(o.status)
  // Status diperbarui sendiri selama halaman terbuka.
  useEffect(() => {
    if (!open) return
    const id = setInterval(() => { if (!document.hidden) load(true) }, 20000)
    return () => clearInterval(id)
  }, [open, load])
  if (!o) return <div className="wrap section"><p className={state.error ? 'error' : 'muted'} role="status">{state.error || 'Membuka pesanan…'}</p>{state.error && <button className="button small" onClick={() => load()}>Coba lagi</button>}</div>
  const at = FLOW.findIndex(([s]) => s === o.status)
  return (
    <div className="wrap section order-page" aria-live="polite">
      <div><h1>{HEAD[o.status]}</h1><p className="muted">Kode <b className="code">{o.code}</b>, {tanggal(o.created_at)}</p></div>
      <div className="order-cols">
        <div className="stack">
          {['baru', 'dicek'].includes(o.status) && <Payment order={o} phone={phone} onSent={async () => { await load(true); setTimeout(() => window.scrollTo(0, 0), 60) }} />}
          {['dibayar', 'dikirim'].includes(o.status) && o.paid_amount != null && o.paid_amount < o.subtotal + (o.shipping || 0) && <Remaining order={o} />}
          {o.status === 'batal' && <section className="block stack"><h2>Pesanan ini dibatalkan penjual</h2>{o.cancel_reason && <p>Alasannya: {o.cancel_reason}</p>}
            {o.paid_amount > 0 && <p className="muted">Anda sudah membayar {rupiah(o.paid_amount)}. Hubungi penjual untuk pengembaliannya.</p>}
            {wa && <a className="button outline" href={wa} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />Tanya penjual lewat WhatsApp</a>}</section>}
          {o.tracking_no && <p className="resi"><Icon name="truck" /><span>Nomor resi <strong>{o.tracking_no}</strong></span></p>}
          {o.status !== 'batal' && <ol className="timeline">{FLOW.map(([s, t, d], i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><i><Icon name="check" size={14} /></i><div><strong>{t}</strong>{i === at && <span>{d}</span>}</div></li>)}</ol>}
        </div>
        <section className="block receipt"><h2>Rincian</h2>
          <ul className="plain">{o.items?.map((i, n) => <li key={n}><span>{i.name}{i.size && `, ${i.size}`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}<li><span>Ongkos kirim</span><b>{o.shipping == null ? 'Belum dihitung' : rupiah(o.shipping)}</b></li></ul>
          <p className="total"><span>{o.shipping == null ? 'Subtotal' : 'Total'}</span><strong>{rupiah(o.subtotal + (o.shipping || 0))}</strong></p>
        </section>
      </div>
    </div>
  )
}
