import { useState } from 'react'
import { insideApp, signInGoogle } from '../lib/auth'
import Icon from './Icon'

export function GoogleButton({ next, soft }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const start = async () => {
    setBusy(true); setError('')
    try { await signInGoogle(next) } catch (e) { setError(e.message); setBusy(false) }
  }
  if (insideApp()) {
    const copy = async () => { try { await navigator.clipboard.writeText(location.href); setCopied(true) } catch { setError('Tekan titik tiga di pojok, lalu pilih Buka di browser.') } }
    return <div className="inside-app"><p className="hint"><Icon name="alert" size={20} /><span>Google tidak bisa dibuka dari dalam aplikasi ini. Buka toko di Chrome atau Safari untuk masuk.</span></p><button type="button" className="button wide" onClick={copy}>{copied ? 'Alamat tersalin' : 'Salin alamat toko'}</button>{error && <p className="error" role="alert">{error}</p>}</div>
  }
  return <><button type="button" className={soft ? 'button outline wide' : 'button wide'} onClick={start} disabled={busy}><Icon name="user" size={20} />{busy ? 'Membuka Google…' : 'Lanjut dengan Google'}</button>{error && <p className="error" role="alert">{error}</p>}</>
}

// Ditampilkan saat pembeli mau memesan tetapi belum masuk.
export function BuyerGate({ count }) {
  return (
    <div className="wrap section"><section className="signin block">
      <i className="signin-icon"><Icon name="lock" size={24} /></i>
      <h1>Masuk dulu untuk memesan</h1>
      <p className="muted">Kami memakai akun Google untuk memastikan setiap pesanan dibuat orang sungguhan. {count} barang di keranjang tetap tersimpan.</p>
      <GoogleButton next="/pesan" />
      <ul className="assure"><li><Icon name="check" size={18} />Toko hanya menerima nama, email, dan foto profil Anda</li><li><Icon name="check" size={18} />Kata sandi Google tidak pernah sampai ke toko</li></ul>
      <p className="muted">Data Anda dipakai sesuai <a href="./privasi.html">kebijakan privasi</a>.</p>
      <a className="link" href="#/produk">Lihat produk lagi</a>
    </section></div>
  )
}
