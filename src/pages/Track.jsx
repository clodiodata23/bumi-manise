import { useState } from 'react'
import Icon from '../components/Icon'
import { trackOrder } from '../lib/api'
import { rupiah, STATUS, useRoute, useStored } from '../lib/util'

const FLOW = [['baru', 'chat'], ['dibayar', 'wallet'], ['dikirim', 'truck'], ['selesai', 'check']]
const tanggal = (d) => new Date(d).toLocaleDateString('id-ID', { dateStyle: 'long' })

export default function Track() {
  const { query } = useRoute()
  const [history, setHistory] = useStored('bm-pesanan', [])
  const [code, setCode] = useState(query.get('kode') || '')
  const [phone, setPhone] = useState(() => history.find((h) => h.code === query.get('kode'))?.phone || '')
  const [state, setState] = useState({})
  const find = async (c, p) => {
    setState({ busy: true })
    try {
      const order = await trackOrder(c, p)
      setState(order ? { order } : { error: 'Pesanan tidak ditemukan. Periksa lagi kode dan nomor WhatsApp yang dipakai saat memesan.' })
    } catch (err) { setState({ error: err.message }) }
  }
  const o = state.order
  const at = o ? FLOW.findIndex(([s]) => s === o.status) : -1
  return (
    <div className="wrap section first track">
      <h1 className="page-title">Cek pesanan</h1>
      {o && (
        <section className="block result" aria-live="polite">
          <h2>{STATUS[o.status]}</h2>
          <p className="muted">{o.code}, dipesan {tanggal(o.created_at)}</p>
          {o.status !== 'batal' && (
            <ol className="progress">{FLOW.map(([s, icon], i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span><Icon name={icon} size={20} /></span>{STATUS[s]}</li>)}</ol>
          )}
          {o.tracking_no && <p className="resi">Nomor resi <strong>{o.tracking_no}</strong></p>}
          <ul className="plain">{o.items?.map((i, n) => <li key={n}><span>{i.name}{i.size && `, ukuran ${i.size}`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
            <li><span>Ongkos kirim</span><b>{o.shipping == null ? 'Menunggu penjual' : rupiah(o.shipping)}</b></li></ul>
          <p className="total"><span>{o.shipping == null ? 'Subtotal' : 'Total'}</span><strong>{rupiah(o.subtotal + (o.shipping || 0))}</strong></p>
        </section>
      )}
      <form onSubmit={(e) => { e.preventDefault(); find(code, phone) }} className="fields block">
        <h2>Cari pesanan</h2>
        <div className="field"><label htmlFor="kode">Kode pesanan</label><input id="kode" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="BM-" autoCapitalize="characters" autoComplete="off" /></div>
        <div className="field"><label htmlFor="hp">Nomor WhatsApp</label><input id="hp" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <button className="button wide" disabled={state.busy}>{state.busy ? 'Mencari…' : 'Cek pesanan'}</button>
      </form>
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
    </div>
  )
}
