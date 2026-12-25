import { useState } from 'react'
import { useStore } from '../App'
import { Picture } from '../components/Art'
import Icon from '../components/Icon'
import { createOrder } from '../lib/api'
import { rupiah, useStored, waLink } from '../lib/util'

const FIELDS = [
  { id: 'name', label: 'Nama penerima', auto: 'name', check: (v) => v.length >= 2, msg: 'Isi nama penerima.' },
  { id: 'phone', label: 'Nomor WhatsApp', auto: 'tel', type: 'tel', hint: 'Contoh: 0812 3456 7890', check: (v) => /^\d{9,15}$/.test(v.replace(/\D/g, '')), msg: 'Isi nomor WhatsApp yang aktif, 9 sampai 15 angka.' },
  { id: 'address', label: 'Alamat lengkap', auto: 'street-address', area: true, hint: 'Jalan, nomor rumah, RT/RW, desa atau kelurahan, kecamatan', check: (v) => v.length >= 8, msg: 'Tulis alamat lengkap supaya paket sampai.' },
  { id: 'city', label: 'Kota atau kabupaten', auto: 'address-level2', half: true, check: (v) => v.length >= 2, msg: 'Isi kota atau kabupaten.' },
  { id: 'postal_code', label: 'Kode pos (boleh kosong)', auto: 'postal-code', half: true, mode: 'numeric', max: 10 },
  { id: 'note', label: 'Catatan untuk penjual (boleh kosong)', area: true, max: 500 },
]

export default function Checkout() {
  const { lines, total, clearCart, settings, reload } = useStore()
  const [form, setForm] = useStored('bm-alamat', {})
  const [, setHistory] = useStored('bm-pesanan', [])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState('')
  const [done, setDone] = useState(null)

  if (done) return <Done done={done} settings={settings} />
  if (!lines.length) {
    return <div className="wrap section empty"><Icon name="bag" size={56} /><h1>Keranjang masih kosong</h1><p>Pilih produk dulu, lalu kembali ke sini untuk memesan.</p><a className="button" href="#/produk">Lihat produk</a></div>
  }

  const submit = async (e) => {
    e.preventDefault()
    const bad = {}
    for (const f of FIELDS) if (f.check && !f.check((form[f.id] || '').trim())) bad[f.id] = f.msg
    setErrors(bad)
    const first = Object.keys(bad)[0]
    if (first) return document.getElementById(first).focus()
    setBusy(true); setFail('')
    try {
      const order = await createOrder(form, lines)
      setDone({ ...order, lines, form })
      setHistory((h) => [{ code: order.code, phone: form.phone, total: order.subtotal, at: Date.now() }, ...h].slice(0, 20))
      clearCart()
      setForm((f) => ({ ...f, note: '' }))
      window.scrollTo(0, 0)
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
        </div>
        <aside className="summary" aria-label="Ringkasan pesanan">
          <h2><Icon name="bag" />Pesanan Anda</h2>
          <ul>{lines.map((l) => (
            <li key={l.id + l.size}><Picture product={l.product} /><span>{l.product.name}<small>{l.size && `Ukuran ${l.size}, `}{l.qty} barang</small></span><b>{rupiah(l.product.price * l.qty)}</b></li>
          ))}</ul>
          <p className="muted">Belum termasuk ongkos kirim. Penjual akan mengabari total akhirnya, jadi Anda belum membayar sekarang.</p>
          {fail && <p className="error" role="alert">{fail}</p>}
          <div className="paybar"><div><span className="muted">Subtotal</span><strong>{rupiah(total)}</strong></div>
            <button className="button" disabled={busy}>{busy ? 'Mengirim…' : 'Buat pesanan'}</button></div>
        </aside>
      </form>
    </div>
  )
}

function Done({ done, settings }) {
  const items = done.lines.map((l) => `- ${l.product.name}${l.size ? ` (${l.size})` : ''} x${l.qty}`).join('\n')
  const wa = waLink(settings.whatsapp, `Halo Bumi Manise, saya sudah memesan.\nKode: ${done.code}\nNama: ${done.form.name}\n${items}\nSubtotal: ${rupiah(done.subtotal)}\nMohon info ongkos kirim dan cara bayar.`)
  return (
    <div className="wrap section first"><div className="block done">
      <span className="big-check"><Icon name="check" size={40} /></span>
      <h1>Pesanan dibuat</h1>
      <p>Simpan kode ini untuk mengecek status pesanan.</p>
      <p className="code">{done.code}</p>
      <p className="total"><span>Subtotal</span><strong>{rupiah(done.subtotal)}</strong></p>
      {settings.payment_info && <div className="pay"><h2>Cara bayar</h2><p>{settings.payment_info}</p></div>}
      {wa
        ? <><p>Kirim pesan ke penjual supaya ongkos kirim segera dihitung.</p><a className="button" href={wa} target="_blank" rel="noreferrer">Konfirmasi lewat WhatsApp</a></>
        : <p>Penjual akan menghubungi Anda di {done.form.phone} dengan ongkos kirim dan cara bayar.</p>}
      <p><a className="link" href={`#/cek-pesanan?kode=${done.code}`}>Cek status pesanan</a></p>
    </div></div>
  )
}
