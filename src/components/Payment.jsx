import { useEffect, useRef, useState } from 'react'
import { useStore } from '../App'
import { DEMO, sendProof } from '../lib/api'
import { shrink } from '../lib/photo'
import { rupiah, waLink } from '../lib/util'
import Icon from './Icon'

// Bayar dengan QRIS lalu kirim foto buktinya.
export default function Payment({ order, phone, onSent }) {
  const { settings } = useStore()
  const total = order.subtotal + (order.shipping || 0)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [again, setAgain] = useState(false)
  const input = useRef(null)
  useEffect(() => () => URL.revokeObjectURL(preview), [preview])

  const wa = (text) => waLink(settings.whatsapp, `Halo Bumi Manise, ${text}`)
  if (order.status === 'baru' && order.shipping == null) {
    const link = wa(`saya sudah memesan dengan kode ${order.code}. Berapa ongkos kirimnya?`)
    return (
      <section className="pay-wait">
        <h2>Menunggu ongkos kirim</h2>
        <p>Penjual menghitung ongkos kirim ke alamat Anda. Setelah totalnya pasti, QRIS untuk membayar muncul di halaman ini.</p>
        {link && <a className="button" href={link} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />Tanya ongkos kirim</a>}
      </section>
    )
  }
  if (order.status === 'dicek' && !again) {
    const link = wa(`saya sudah membayar pesanan ${order.code} sebesar ${rupiah(total)}. Bukti bayarnya sudah saya unggah di toko, mohon dicek.`)
    return (
      <section className="pay-wait">
        <svg className="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /><path d="M20 33l8.500 8.500L45 24" /></svg>
        <h2>Bukti bayar terkirim</h2>
        <p>Penjual mencocokkannya dengan uang yang masuk. Status di halaman ini berubah setelah pembayaran diterima.</p>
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
    try { await sendProof(order.code, phone, file); setFile(null); setAgain(false); await onSent() } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(total)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setError('Tidak bisa menyalin. Ketik nominalnya secara manual.') }
  }
  const save = async () => {
    try {
      const url = URL.createObjectURL(await (await fetch(settings.qris_image)).blob())
      Object.assign(document.createElement('a'), { href: url, download: 'QRIS Bumi Manise.jpg' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch { setError('Gambar belum bisa disimpan. Ambil tangkapan layar saja.') }
  }
  return (
    <section className="payment" aria-labelledby="bayar">
      <h2 id="bayar">Bayar pesanan</h2>
      {order.payment_note && <p className="notice" role="alert"><Icon name="alert" size={20} /><span>Bukti sebelumnya belum diterima: {order.payment_note}</span></p>}
      <div className="amount"><span>Jumlah yang harus dibayar</span><strong>{rupiah(total)}</strong><button className="button outline small" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={18} />{copied ? 'Tersalin' : 'Salin'}</button></div>
      <div className="pay-grid">
        {(settings.qris_image || DEMO) && (
          <div className="qris">
            {settings.qris_image ? <img src={settings.qris_image} alt="Kode QRIS toko Bumi Manise" /> : <p>QRIS toko Anda tampil di sini</p>}
            {settings.qris_image && <button className="button outline small" onClick={save}><Icon name="down" size={18} />Simpan QRIS</button>}
          </div>
        )}
        <div className="pay-steps">
          <ol>
            {settings.qris_image || DEMO
              ? <><li>Simpan QRIS, atau pindai langsung dari HP lain.</li><li>Buka aplikasi bank atau dompet digital, pilih bayar dengan QRIS, lalu ambil gambarnya dari galeri.</li></>
              : <li>{settings.payment_info ? 'Bayar ke tujuan di bawah ini.' : 'Minta cara bayar ke penjual lewat WhatsApp.'}</li>}
            <li>Masukkan jumlah yang sama persis: <strong>{rupiah(total)}</strong>.</li>
            <li>Ambil tangkapan layar tanda berhasil, lalu unggah di bawah.</li>
          </ol>
          {settings.payment_info && <p className="other"><span className="muted">{settings.qris_image ? 'Cara bayar lain' : 'Tujuan pembayaran'}</span>{settings.payment_info}</p>}
        </div>
      </div>
      <div className="proof">
        <input ref={input} id="bukti" type="file" accept="image/*" onChange={choose} aria-label="Pilih foto bukti bayar" />
        {file ? (
          <div className="proof-ready"><img src={preview} alt="Bukti bayar yang dipilih" /><div><p>Pastikan jumlah, tanggal, dan nama penerima terbaca.</p>
            <button className="button" onClick={send} disabled={busy}>{busy ? 'Mengirim…' : 'Kirim bukti bayar'}</button>
            <button className="link" onClick={() => input.current.click()} disabled={busy}>Pilih foto lain</button></div></div>
        ) : <button className="proof-pick" onClick={() => input.current.click()}><Icon name="image" size={28} /><strong>Unggah bukti bayar</strong><span className="muted">Tangkapan layar atau foto struk</span></button>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  )
}
