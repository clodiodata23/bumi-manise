import { useCallback, useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { rupiah, waLink } from '../lib/util'

const tanggal = (d) => (d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'belum pernah')
const FILTERS = [['', 'Semua', () => true], ['pesan', 'Pernah memesan', (c) => c.orders > 0], ['belum', 'Belum memesan', (c) => !c.orders], ['blokir', 'Diblokir', (c) => c.blocked]]

export default function Customers({ kit: { db, run, notify, open } }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState('')
  const load = useCallback(() => run(db.rpc('list_customers')).then((d) => { setRows(d); setError('') }).catch((e) => setError(e.message)), [db, run])
  useEffect(() => { load() }, [load])
  if (!rows) return <p className={error ? 'error status' : 'status'}>{error || 'Memuat pelanggan…'}</p>
  const buyers = rows.filter((c) => !c.admin)
  const word = q.trim().toLowerCase()
  const list = buyers.filter(FILTERS.find(([k]) => k === filter)[2]).filter((c) => `${c.name} ${c.email} ${c.phone || ''}`.toLowerCase().includes(word))
  const block = async (c) => {
    if (!c.blocked && !confirm(`Blokir ${c.email}? Akun ini tetap bisa melihat produk, tetapi tidak bisa memesan. Pesanan yang sudah ada tidak berubah.`)) return
    setBusy(c.id)
    try { await run(db.rpc('set_buyer_block', { p_user: c.id, p_block: !c.blocked })); notify(c.blocked ? 'Blokir dibuka' : 'Akun diblokir') } catch (e) { notify(e.message, true) }
    await load(); setBusy('')
  }
  return (
    <>
      <h1>Pelanggan</h1>
      <p className="muted">Akun yang pernah masuk ke toko. Pesanan lama tanpa akun Google tidak masuk daftar ini.</p>
      <label className="search solo"><Icon name="search" size={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, atau nomor" aria-label="Cari pelanggan" /></label>
      <div className="chips" role="group" aria-label="Saring pelanggan">{FILTERS.map(([k, n, f]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{n} <small>{buyers.filter(f).length}</small></button>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
      {!list.length ? <div className="empty"><Icon name="user" size={48} /><p>{buyers.length ? 'Tidak ada pelanggan yang cocok.' : 'Belum ada pembeli yang masuk. Mereka muncul di sini setelah masuk dengan Google.'}</p></div> : (
        <ul className="people">{list.map((c) => (
          <li key={c.id} className="block">
            <div className="person"><i aria-hidden="true">{(c.name || c.email || '?')[0].toUpperCase()}</i><div><strong>{c.name || c.email}</strong><small>{c.email}</small></div>{c.blocked && <span className="tag red">Diblokir</span>}</div>
            <dl><div><dt>Pesanan</dt><dd>{c.orders}{c.cancelled > 0 && <small> ({c.cancelled} batal)</small>}</dd></div><div><dt>Total belanja</dt><dd>{rupiah(c.spent)}</dd></div></dl>
            <p className="muted">Terakhir masuk {tanggal(c.last_seen)}<br />Pertama kali {tanggal(c.joined)}</p>
            <div className="person-actions">
              {c.orders > 0 && <button className="button soft small" onClick={() => open('pesanan', `akun:${c.id}`)}>Lihat pesanan</button>}
              {c.phone && <a className="button outline small" target="_blank" rel="noreferrer" href={waLink(c.phone, `Halo ${c.name || ''}, ini Bumi Manise.`)}><Icon name="chat" size={17} />Chat</a>}
              <button className="button outline small hapus" disabled={busy === c.id} onClick={() => block(c)} aria-label={`${c.blocked ? 'Buka blokir' : 'Blokir'} ${c.email}`}>{c.blocked ? 'Buka blokir' : 'Blokir'}</button>
            </div>
          </li>
        ))}</ul>
      )}
    </>
  )
}
