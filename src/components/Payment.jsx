import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import { DEMO, sendProof } from '../lib/api'
import { shrink } from '../lib/photo'
import { rupiah, waLink } from '../lib/util'
import Icon from './Icon'

// Semua tujuan pembayaran yang sudah diisi admin.
export const payWays = (s) => [
  ...(s.qris_image || DEMO ? [{ id: 'QRIS', name: 'QRIS', qris: true }] : []),
  ...(s.payment_accounts || []).map((a) => ({ id: `${a.name} ${a.number}`, ...a })),
]

function Copy({ text, label = 'Salin' }) {
  const [state, setState] = useState('')
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('Tersalin') } catch { setState('Salin manual') }
    setTimeout(() => setState(''), 2000)
  }
  return <button type="button" className="button outline small" onClick={copy} aria-label={state ? undefined : `${label} ${text}`}><Icon name={state === 'Tersalin' ? 'check' : 'copy'} size={18} />{state || label}</button>
}

// Pilih QRIS atau rekening, lalu nomornya tampil besar dan bisa disalin.
export function Destination({ way, setWay }) {
  const { settings } = useStore()
  const [error, setError] = useState('')
  const ways = payWays(settings)
  const at = ways.find((w) => w.id === way) || ways[0]
  const save = async () => {
    try {
      const url = URL.createObjectURL(await (await fetch(settings.qris_image)).blob())
      Object.assign(document.createElement('a'), { href: url, download: 'QRIS Bumi Manise.jpg' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch { setError('Gambar belum bisa disimpan. Ambil tangkapan layar saja.') }
  }
  if (!at) {
    const link = waLink(settings.whatsapp, 'Halo Bumi Manise, saya mau membayar pesanan. Ke rekening mana saya transfer?')
    return settings.payment_info
      ? <div className="account-card"><span>Bayar ke</span><strong className="free">{settings.payment_info}</strong></div>
      : <div className="notice"><Icon name="alert" size={20} /><span>Penjual belum mengisi rekening. {link && <a href={link} target="_blank" rel="noreferrer">Tanyakan lewat WhatsApp</a>}</span></div>
  }
  return (
    <div className="destination">
      {ways.length > 1 && <fieldset className="options"><legend className="sr">Cara bayar</legend>{ways.map((w) => <label key={w.id}><input type="radio" name="cara" checked={w === at} onChange={() => setWay(w.id)} /><span>{w.name}</span></label>)}</fieldset>}
      {at.qris ? (
        <div className="qris">
          {settings.qris_image ? <img src={settings.qris_image} alt="Kode QRIS toko Bumi Manise" /> : <p>QRIS toko Anda tampil di sini</p>}
          <div><strong>Pindai dengan aplikasi bank atau dompet digital apa saja</strong><p className="muted">Membuka toko dari HP yang sama? Simpan gambarnya, lalu pilih dari galeri di aplikasi bank Anda.</p>
            {settings.qris_image && <button type="button" className="button outline small" onClick={save}><Icon name="down" size={18} />Simpan QRIS</button>}</div>
        </div>
      ) : (
        <div className="account-card"><span>Transfer ke {at.name}</span><strong>{at.number}</strong><small>a.n. {at.holder}</small><Copy text={at.number.replace(/[^\d]/g, '') || at.number} label="Salin nomor" /></div>
      )}
      {settings.payment_info && <p className="muted pay-note">{settings.payment_info}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

export default function Payment({ order, phone, onSent }) {
  const { settings } = useStore()
  const total = order.subtotal + (order.shipping || 0)
  const noShip = order.shipping == null
  const [way, setWay] = useState(order.pay_method || payWays(settings)[0]?.id || '')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [again, setAgain] = useState(false)
  const input = useRef(null)
  useEffect(() => () => URL.revokeObjectURL(preview), [preview])
  const wa = (text) => waLink(settings.whatsapp, `Halo Bumi Manise, ${text}`)

  if (order.status === 'dicek' && order.proof_at && !again) {
    const link = wa(`saya sudah membayar pesanan ${order.code} sebesar ${rupiah(order.proof_amount ?? total)}. Bukti bayarnya sudah saya unggah di toko, mohon dicek.`)
    return (
      <section className="pay-wait">
        <svg className="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /><path d="M20 33l8.500 8.500L45 24" /></svg>
        <h2>Bukti bayar terkirim</h2>
        <p>Penjual mencocokkannya dengan uang yang masuk. Kalau sesuai, pesanan langsung disiapkan dan status di halaman ini berubah.</p>
        {link && <a className="button" href={link} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />Kabari penjual lewat WhatsApp</a>}
        <button className="link" onClick={() => setAgain(true)}>Ganti bukti bayar</button>
      </section>
    )
  }

  const choose = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setError('')
    try {
      const small = await shrink(f, 1400)
      setFile(small)
      setPreview(URL.createObjectURL(small))
    } catch (err) { setError(err.message) }
  }
  const send = async () => {
    setBusy(true); setError('')
    try { await sendProof(order.code, phone, file, way); setFile(null); setAgain(false); await onSent() } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const manual = wa(`saya mau mengirim bukti bayar pesanan ${order.code} sebesar ${rupiah(total)}.`)
  return (
    <section className="payment" aria-labelledby="bayar">
      <h2 id="bayar">Bayar pesanan</h2>
      {order.payment_note && <p className="notice" role="alert"><Icon name="alert" size={20} /><span>Bukti sebelumnya belum diterima: {order.payment_note}. Silakan kirim ulang.</span></p>}
      <div className="amount"><span>{noShip ? 'Harga barang' : 'Jumlah yang harus dibayar'}</span><strong>{rupiah(total)}</strong><Copy text={String(total)} label="Salin jumlah" /></div>
      {noShip && <p className="hint"><Icon name="truck" size={20} /><span>Belum termasuk ongkos kirim. Bayar harga barang sekarang dan ongkirnya menyusul, atau tunggu total lengkapnya muncul di sini setelah dihitung penjual.</span></p>}
      <div className="step"><h3><i>1</i>Bayar ke</h3><Destination way={way} setWay={setWay} /></div>
      <div className="step proof"><h3><i>2</i>Kirim bukti bayar</h3>
        <input ref={input} id="bukti" type="file" accept="image/*" onChange={choose} aria-label="Pilih foto bukti bayar" />
        {file ? (
          <div className="proof-ready"><img src={preview} alt="Bukti bayar yang dipilih" /><div><p>Pastikan jumlah, tanggal, dan nama penerima terbaca.</p>
            <button className="button" onClick={send} disabled={busy}>{busy ? 'Mengirim…' : 'Kirim bukti bayar'}</button>
            <button className="link" onClick={() => input.current.click()} disabled={busy}>Pilih foto lain</button></div></div>
        ) : <button className="proof-pick" onClick={() => input.current.click()}><Icon name="image" size={28} /><span><strong>Pilih foto bukti bayar</strong><small>Tangkapan layar atau foto struk</small></span></button>}
        {error && <p className="error" role="alert">{error} {manual && <a href={manual} target="_blank" rel="noreferrer">Kirim lewat WhatsApp</a>}</p>}
      </div>
    </section>
  )
}

// Ongkir dihitung setelah pembeli membayar harga barang.
export function Remaining({ order }) {
  const { settings } = useStore()
  const [way, setWay] = useState('')
  const left = order.subtotal + (order.shipping || 0) - (order.paid_amount || 0)
  const link = waLink(settings.whatsapp, `Halo Bumi Manise, saya sudah membayar kekurangan pesanan ${order.code} sebesar ${rupiah(left)}. Ini buktinya:`)
  return (
    <section className="payment" aria-labelledby="sisa">
      <h2 id="sisa">Kekurangan pembayaran</h2>
      <div className="amount"><span>Ongkos kirim yang belum dibayar</span><strong>{rupiah(left)}</strong><Copy text={String(left)} label="Salin jumlah" /></div>
      <Destination way={way} setWay={setWay} />
      {link && <a className="button" href={link} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />Kirim buktinya lewat WhatsApp</a>}
    </section>
  )
}
