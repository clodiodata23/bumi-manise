import { useStore } from '../App'
import { GoogleButton } from '../components/SignIn'
import Icon from '../components/Icon'

export default function SignIn() {
  const { settings } = useStore()
  return (
    <div className="wrap section"><section className="signin block">
      <i className="signin-icon"><Icon name="user" size={24} /></i>
      <h1>Masuk</h1>
      {settings.require_login
        ? <><p className="muted">Pakai akun Google untuk memesan dan melihat pesanan Anda di semua perangkat.</p><GoogleButton next="/akun" /></>
        : <><p className="muted">Pembeli bisa langsung memesan tanpa masuk.</p><a className="button wide" href="#/produk">Lihat produk</a></>}
      <a className="staff" href="#/admin"><Icon name="store" size={20} /><span><strong>Pengelola toko</strong><small>Masuk ke halaman admin</small></span><Icon name="next" size={18} /></a>
    </section></div>
  )
}
