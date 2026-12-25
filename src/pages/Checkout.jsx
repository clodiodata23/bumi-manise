import { useEffect, useState } from 'react'
import { BuyerGate } from '../components/SignIn'
import { useStore } from '../App'
import { payWays } from '../components/Payment'
import { Picture } from '../components/Picture'
import Icon from '../components/Icon'
import { createOrder } from '../lib/api'
import { go, remember, rupiah, useStored } from '../lib/util'

const FIELDS = [
  { id: 'name', label: 'Nama penerima', auto: 'name', check: (v) => v.length >= 2, msg: 'Isi nama penerima.' },
  { id: 'phone', label: 'Nomor WhatsApp', auto: 'tel', type: 'tel', hint: 'Contoh: 0812 3456 7890', check: (v) => /^\d{9,15}$/.test(v.replace(/\D/g, '')), msg: 'Isi nomor WhatsApp yang aktif, 9 sampai 15 angka.' },
  { id: 'address', label: 'Alamat lengkap', auto: 'street-address', area: true, hint: 'Jalan, nomor rumah, RT/RW, desa atau kelurahan, kecamatan', check: (v) => v.length >= 8, msg: 'Tulis alamat lengkap supaya paket sampai.' },
  { id: 'city', label: 'Kota atau kabupaten', auto: 'address-level2', half: true, check: (v) => v.length >= 2, msg: 'Isi kota atau kabupaten.' },
  { id: 'postal_code', label: 'Kode pos (boleh kosong)', auto: 'postal-code', half: true, mode: 'numeric', max: 10 },
  { id: 'note', label: 'Catatan untuk penjual (boleh kosong)', area: true, max: 500 },
]

export default function Checkout() {
  const { lines, count, total, clearCart, settings, reload, account } = useStore()
  const [form, setForm] = useStored('bm-alamat', {})
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState('')
  const zones = settings.shipping_zones || []
  useEffect(() => { if (account?.google && account.name) setForm((f) => (f.name ? f : { ...f, name: account.name })) }, [account, setForm])
  const ways = payWays(settings).map((w) => w.name)
  const zone = zones.find((z) => z.name === form.zone)

  if (!lines.length) {
    return <div className="wrap section empty"><Icon name="bag" size={48} /><h1>Keranjang masih kosong</h1><p>Pilih produk dulu, lalu kembali ke sini untuk memesan.</p><a className="button" href="#/produk">Lihat produk</a></div>
  }

  if (settings.require_login && !account?.google && !account?.admin) return <BuyerGate count={count} />

  const submit = async (e) => {
    e.preventDefault()
    const bad = {}
    for (const f of FIELDS) if (f.check && !f.check((form[f.id] || '').trim())) bad[f.id] = f.msg
    if (zones.length && !zone && form.zone !== 'lain') bad.zone = 'Pilih wilayah pengiriman.'
    setErrors(bad)
    const first = Object.keys(bad)[0]
    if (first) return document.getElementById(first).focus()
    setBusy(true); setFail('')
    try {
      const order = await createOrder({ ...form, zone: zone ? zone.name : '' }, lines)
      remember({ code: order.code, phone: form.phone, total: order.subtotal + (order.shipping || 0), at: Date.now(), own: !!account, items: lines.map((l) => ({ id: l.id, name: l.product.name, size: l.size, qty: l.qty })) })
      setForm((f) => ({ ...f, note: '' }))
      go(`/cek-pesanan?kode=${order.code}`)
      clearCart()
    } catch (err) {
      setFail(err.message)
      reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wrap section first">
      <h1 className="page-title">Pemesanan</h1>
      <form className="checkout" onSubmit={submit} noValidate>
        <div className="fields block">
          <h2><Icon name="pin" />Alamat kirim</h2>
          {account && <p className="who"><Icon name="check" size={18} /><span>Memesan sebagai {account.email}</span></p>}
          {FIELDS.map((f) => {
            const Tag = f.area ? 'textarea' : 'input'
            const help = errors[f.id] || f.hint
            return (
              <div key={f.id} className={f.half ? 'field half' : 'field'}>
                <label htmlFor={f.id}>{f.label}</label>
                <Tag id={f.id} type={f.area ? undefined : f.type || 'text'} rows={f.area ? 3 : undefined} autoComplete={f.auto} inputMode={f.mode}
                  maxLength={f.max || 500} value={form[f.id] || ''} aria-invalid={!!errors[f.id]} aria-describedby={help ? `${f.id}-info` : undefined}
                  onChange={(e) => { setForm({ ...form, [f.id]: e.target.value }); if (errors[f.id]) setErrors({ ...errors, [f.id]: '' }) }} />
                {help && <span id={`${f.id}-info`} className={errors[f.id] ? 'error' : 'muted'}>{help}</span>}
              </div>
            )
          })}
          {zones.length > 0 && (
            <div className="field">
              <label htmlFor="zone">Wilayah pengiriman</label>
              <select id="zone" value={form.zone || ''} aria-invalid={!!errors.zone} onChange={(e) => { setForm({ ...form, zone: e.target.value }); setErrors({ ...errors, zone: '' }) }}>
                <option value="" disabled>Pilih wilayah</option>
                {zones.map((z) => <option key={z.name} value={z.name}>{z.name}, {rupiah(z.price)}</option>)}
                <option value="lain">Wilayah lain, ongkir dihitung penjual</option>
              </select>
              {errors.zone && <span className="error">{errors.zone}</span>}
            </div>
          )}
        </div>
        <aside className="summary" aria-label="Ringkasan pesanan">
          <h2><Icon name="bag" />Pesanan Anda</h2>
          <ul>{lines.map((l) => (
            <li key={l.id + l.size}><Picture product={l.product} /><span>{l.product.name}<small>{l.size && `Ukuran ${l.size}, `}{l.qty} barang</small></span><b>{rupiah(l.product.price * l.qty)}</b></li>
          ))}</ul>
          <dl className="sums"><div><dt>Subtotal</dt><dd>{rupiah(total)}</dd></div><div><dt>Ongkos kirim</dt><dd>{zone ? rupiah(zone.price) : 'Dihitung penjual'}</dd></div></dl>
          {ways.length > 0 && <p className="ways"><Icon name="wallet" size={20} /><span>Bayar dengan {[...new Set(ways)].join(', ')}</span></p>}
          <p className="muted">Nomor pembayaran dan tempat mengirim bukti muncul setelah pesanan dibuat.{!zone && ' Ongkos kirim dihitung penjual dan bisa dibayar menyusul.'}</p>
          {fail && <p className="error" role="alert">{fail}</p>}
          <div className="paybar"><div><span className="muted">{zone ? 'Total' : 'Subtotal'}</span><strong>{rupiah(total + (zone?.price || 0))}</strong></div>
            <button className="button" disabled={busy}>{busy ? 'Mengirim…' : 'Buat pesanan'}</button></div>
        </aside>
      </form>
    </div>
  )
}
