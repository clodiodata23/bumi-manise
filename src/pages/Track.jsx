import { useCallback, useEffect, useState } from 'react'
import Icon from '../components/Icon'
import Payment from '../components/Payment'
import { trackOrder } from '../lib/api'
import { rupiah, STATUS, useRoute, useStored } from '../lib/util'

const FLOW = [['baru', 'wallet', 'Bayar'], ['dicek', 'search', 'Dicek'], ['dibayar', 'box', 'Disiapkan'], ['dikirim', 'truck', 'Dikirim'], ['selesai', 'check', 'Selesai']]
const tanggal = (d) => new Date(d).toLocaleDateString('id-ID', { dateStyle: 'long' })

export default function Track() {
  const { query } = useRoute()
  const wanted = query.get('kode') || ''
  const [history, setHistory] = useStored('bm-pesanan', [])
  const [code, setCode] = useState(wanted)
  const [phone, setPhone] = useState(() => history.find((h) => h.code === wanted)?.phone || '')
  const [state, setState] = useState({})
  const find = useCallback(async (c, p, quiet) => {
    if (!quiet) setState({ busy: true })
    try {
      const order = await trackOrder(c, p)
      setState(order ? { order, phone: p } : { error: 'Pesanan tidak ditemukan. Periksa lagi kode dan nomor WhatsApp yang dipakai saat memesan.' })
    } catch (err) { if (!quiet) setState({ error: err.message }) }
  }, [])
  // Pesanan yang baru dibuat langsung terbuka.
  useEffect(() => { if (wanted && phone) find(wanted, phone) }, []) // eslint-disable-line
  const o = state.order
  const open = o && !['selesai', 'batal'].includes(o.status)
  // Status diperbarui sendiri selama halaman terbuka.
  useEffect(() => {
    if (!open) return
    const id = setInterval(() => { if (!document.hidden) find(o.code, state.phone, true) }, 20000)
    return () => clearInterval(id)
  }, [open, o?.code, state.phone, find])

  const at = o ? FLOW.findIndex(([s]) => s === o.status) : -1
  const fresh = query.get('baru') && o?.code === wanted && o.status === 'baru'
  return (
    <div className="wrap section first track">
      <h1 className={o ? 'sr' : ''}>{o ? 'Pesanan Anda' : 'Cek pesanan'}</h1>
      {state.busy && <p className="muted" role="status">Membuka pesanan…</p>}
      {o && (
        <div className="result" aria-live="polite">
          <header className="order-top">
            <div><h2>{fresh ? 'Pesanan dibuat' : STATUS[o.status]}</h2><p className="muted">Dipesan {tanggal(o.created_at)}</p></div>
            <p className="code">{o.code}</p>
          </header>
          {o.status !== 'batal' && (
            <ol className="progress">{FLOW.map(([s, icon, n], i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span><Icon name={icon} size={18} /></span>{n}</li>)}</ol>
          )}
          {['baru', 'dicek'].includes(o.status) && <Payment order={o} phone={state.phone} onSent={async () => { await find(o.code, state.phone, true); setTimeout(() => window.scrollTo(0, 0), 60) }} />}
          {o.tracking_no && <p className="resi">Nomor resi <strong>{o.tracking_no}</strong></p>}
          <section className="receipt">
            <h2>Rincian</h2>
            <ul className="plain">{o.items?.map((i, n) => <li key={n}><span>{i.name}{i.size && `, ukuran ${i.size}`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
              <li><span>Ongkos kirim</span><b>{o.shipping == null ? 'Dihitung penjual' : rupiah(o.shipping)}</b></li></ul>
            <p className="total"><span>{o.shipping == null ? 'Subtotal' : 'Total'}</span><strong>{rupiah(o.subtotal + (o.shipping || 0))}</strong></p>
          </section>
        </div>
      )}
      {history.length > 0 && (
        <section className="block" aria-labelledby="riwayat">
          <div className="heading"><h2 id="riwayat">Pesanan di perangkat ini</h2><button className="link" onClick={() => setHistory([])}>Hapus riwayat</button></div>
          <ul className="history">{history.map((h) => (
            <li key={h.code}><button onClick={() => { setCode(h.code); setPhone(h.phone); find(h.code, h.phone); window.scrollTo(0, 0) }}>
              <Icon name="box" /><span><strong>{h.code}</strong><small>{tanggal(h.at)}, {rupiah(h.total)}</small></span><Icon name="next" size={20} />
            </button></li>
          ))}</ul>
        </section>
      )}
      <form onSubmit={(e) => { e.preventDefault(); find(code, phone) }} className="fields block">
        <h2>Cari pesanan lain</h2>
        <div className="field"><label htmlFor="kode">Kode pesanan</label><input id="kode" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="BM-" autoCapitalize="characters" autoComplete="off" /></div>
        <div className="field"><label htmlFor="hp">Nomor WhatsApp</label><input id="hp" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <button className="button wide" disabled={state.busy}>{state.busy ? 'Mencari…' : 'Cek pesanan'}</button>
      </form>
    </div>
  )
}
