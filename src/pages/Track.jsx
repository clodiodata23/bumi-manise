import { useState } from 'react'
import { trackOrder } from '../lib/api'
import { rupiah, STATUS, useRoute } from '../lib/util'

const FLOW = ['baru', 'dibayar', 'dikirim', 'selesai']

export default function Track() {
  const { query } = useRoute()
  const [code, setCode] = useState(query.get('kode') || '')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    setState({ busy: true })
    try {
      const order = await trackOrder(code, phone)
      setState(order ? { order } : { error: 'Pesanan tidak ditemukan. Periksa lagi kode dan nomor WhatsApp yang dipakai saat memesan.' })
    } catch (err) { setState({ error: err.message }) }
  }
  const o = state.order
  return (
    <div className="wrap section first track">
      <h1>Cek pesanan</h1>
      <form onSubmit={submit} className="fields">
        <div className="field"><label htmlFor="kode">Kode pesanan</label><input id="kode" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="BM-" autoCapitalize="characters" autoComplete="off" /></div>
        <div className="field"><label htmlFor="hp">Nomor WhatsApp</label><input id="hp" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
        <button className="button" disabled={state.busy}>{state.busy ? 'Mencari…' : 'Cek pesanan'}</button>
        {state.error && <p className="error" role="alert">{state.error}</p>}
      </form>
      {o && (
        <section className="result" aria-live="polite">
          <h2>{STATUS[o.status]}</h2>
          <p className="muted">{o.code}, dipesan {new Date(o.created_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
          {o.status !== 'batal' && (
            <ol className="progress">{FLOW.map((s, i) => <li key={s} className={i <= FLOW.indexOf(o.status) ? 'on' : ''}>{STATUS[s]}</li>)}</ol>
          )}
          {o.tracking_no && <p>Nomor resi: <strong>{o.tracking_no}</strong></p>}
          <ul className="plain">{o.items?.map((i, n) => <li key={n}><span>{i.name}{i.size && `, ukuran ${i.size}`} x{i.qty}</span><b>{rupiah(i.price * i.qty)}</b></li>)}
            <li><span>Ongkos kirim</span><b>{o.shipping == null ? 'Menunggu penjual' : rupiah(o.shipping)}</b></li></ul>
          <p className="total"><span>{o.shipping == null ? 'Subtotal' : 'Total'}</span><strong>{rupiah(o.subtotal + (o.shipping || 0))}</strong></p>
        </section>
      )}
    </div>
  )
}
