import { useState } from 'react'
import { useStore } from '../App'
import { GoogleButton } from '../components/SignIn'
import Icon from '../components/Icon'
import { signOut } from '../lib/auth'
import { go, useStored, waLink } from '../lib/util'

const FIELDS = [['name', 'Nama penerima', 'name'], ['phone', 'Nomor WhatsApp', 'tel'], ['address', 'Alamat lengkap', 'street-address'], ['city', 'Kota atau kabupaten', 'address-level2'], ['postal_code', 'Kode pos', 'postal-code']]
const HELP = [
  ['Bagaimana cara memesan?', 'Pilih produk, isi alamat, lalu bayar dan kirim buktinya. Toko bisa meminta Anda masuk dengan Google dulu.'],
  ['Bagaimana cara membayar?', 'Setelah memesan, nomor rekening atau QRIS dan jumlahnya muncul di halaman pesanan. Bayar, lalu unggah tangkapan layarnya di sana.'],
  ['Kapan pesanan dikirim?', 'Setelah penjual menerima pembayaran Anda. Nomor resi muncul di halaman pesanan.'],
  ['Ganti HP, di mana pesanan saya?', 'Buka Pesanan, lalu cari dengan kode pesanan dan nomor WhatsApp Anda.'],
]

export default function Account() {
  const { settings, favorites, account } = useStore()
  const [form, setForm] = useStored('bm-alamat', {})
  const [orders] = useStored('bm-pesanan', [])
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState(form)
  const wa = waLink(settings.whatsapp, 'Halo Bumi Manise, saya mau bertanya.')
  const ig = (settings.instagram || '').replace(/^@/, '')
  const name = account?.name || form.name
  const leave = async () => { await signOut(); go('/'); location.reload() }
  return (
    <div className="wrap section account">
      <header className="me"><span aria-hidden="true">{(name || account?.email || 'T').trim()[0].toUpperCase()}</span><div><h1>{name || (account ? 'Akun saya' : 'Tamu')}</h1><p className="muted">{account?.email || form.phone || 'Belum masuk'}</p></div>{account && <button className="button outline small" onClick={leave}>Keluar</button>}</header>
      {account?.admin && <section className="manage" aria-label="Pengelola toko">
        <div><Icon name="store" /><span><strong>Kelola toko</strong><small>Anda masuk sebagai pengelola.</small></span></div>
        <p><a className="button small" href="#/admin/produk">Produk</a><a className="button small" href="#/admin/pesanan">Pesanan masuk</a></p>
      </section>}
      {!account && settings.require_login && <section className="block buyer-in"><div><h2>Masuk untuk memesan</h2><p className="muted">Pesanan Anda tersimpan di akun dan bisa dibuka dari HP mana pun.</p></div><GoogleButton next="/akun" /></section>}
      <ul className="menu">
        <li><a href="#/cek-pesanan"><Icon name="box" /><span>Pesanan saya</span>{orders.length > 0 && <b>{orders.length}</b>}<Icon name="next" size={18} /></a></li>
        <li><a href="#/favorit"><Icon name="heart" /><span>Favorit</span>{favorites.length > 0 && <b>{favorites.length}</b>}<Icon name="next" size={18} /></a></li>
      </ul>
      <section className="block">
        <div className="heading"><h2>Alamat kirim</h2>{!edit && <button className="link" onClick={() => { setDraft(form); setEdit(true) }}>{form.address ? 'Ubah' : 'Isi alamat'}</button>}</div>
        {edit ? (
          <form className="fields" onSubmit={(e) => { e.preventDefault(); setForm({ ...form, ...draft }); setEdit(false) }}>
            {FIELDS.map(([k, n, auto]) => <div key={k} className={k === 'city' || k === 'postal_code' ? 'field half' : 'field'}><label htmlFor={`a-${k}`}>{n}</label><input id={`a-${k}`} type={k === 'phone' ? 'tel' : 'text'} autoComplete={auto} maxLength="500" value={draft[k] || ''} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></div>)}
            <div className="form-actions"><button className="button small">Simpan alamat</button><button type="button" className="link" onClick={() => setEdit(false)}>Batal</button></div>
          </form>
        ) : <p className={form.address ? '' : 'muted'}>{form.address ? [form.address, form.city, form.postal_code].filter(Boolean).join(', ') : 'Isi sekali, dipakai otomatis saat memesan. Tersimpan hanya di perangkat ini.'}</p>}
      </section>
      <section className="block help"><h2>Bantuan</h2>
        {HELP.map(([t, d]) => <details key={t} className="more"><summary>{t}</summary><p>{d}</p></details>)}
      </section>
      <ul className="menu">
        {wa && <li><a href={wa} target="_blank" rel="noreferrer"><Icon name="chat" /><span>Chat penjual</span><Icon name="next" size={18} /></a></li>}
        {ig && <li><a href={`https://instagram.com/${encodeURIComponent(ig)}`} target="_blank" rel="noreferrer"><Icon name="image" /><span>Instagram</span><Icon name="next" size={18} /></a></li>}
        <li><a href="./privasi.html"><Icon name="lock" /><span>Kebijakan privasi</span><Icon name="next" size={18} /></a></li>
        {!account?.admin && <li><a href="#/admin"><Icon name="store" /><span>Masuk sebagai pengelola toko</span><Icon name="next" size={18} /></a></li>}
      </ul>
    </div>
  )
}
