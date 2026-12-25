import { lazy, Suspense, useState } from 'react'
import logo from '../assets/mark.webp'
import Icon from '../components/Icon'

const Cloth = lazy(() => import('../components/Cloth').catch(() => ({ default: () => null })))

export default function Login({ db }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [see, setSee] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    const f = new FormData(e.currentTarget)
    const { error } = await db.auth.signInWithPassword({ email: f.get('email').trim(), password: f.get('password') })
    setBusy(false)
    if (error) setError(error.code === 'invalid_credentials' ? 'Email atau kata sandi salah.' : 'Belum bisa masuk. Periksa internet lalu coba lagi.')
  }
  return (
    <main className="gate">
      <div className="gate-art"><Suspense fallback={null}><Cloth /></Suspense>
        <a className="gate-back" href="#/"><Icon name="back" size={20} />Kembali ke toko</a>
        <div className="gate-words"><p>Bumi Manise</p><span>Dari Bumi Maluku, Untuk Dunia.</span></div>
      </div>
      <div className="gate-form">
        <form className="fields" onSubmit={submit}>
          <img src={logo} alt="" width="46" height="55" />
          <div><h1>Masuk admin</h1><p className="muted">Kelola produk, pesanan, dan keuangan toko.</p></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" /></div>
          <div className="field"><label htmlFor="password">Kata sandi</label><div className="secret"><input id="password" name="password" type={see ? 'text' : 'password'} required autoComplete="current-password" /><button type="button" className="icon-button" onClick={() => setSee(!see)} aria-label={see ? 'Sembunyikan sandi' : 'Lihat sandi'} aria-pressed={see}><Icon name="eye" size={20} /></button></div></div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button wide" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
          <p className="muted gate-note">Pembeli tidak perlu masuk. <a href="#/">Lanjut belanja</a></p>
        </form>
      </div>
    </main>
  )
}
