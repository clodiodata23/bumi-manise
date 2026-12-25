import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { rupiah, STATUS } from '../lib/util'

const PERIODS = [['bulan', 'Bulan ini'], ['7', '7 hari'], ['30', '30 hari'], ['semua', 'Semua']]
const since = (p) => {
  const d = new Date(); d.setHours(0, 0, 0, 0)
  if (p === 'bulan') { d.setDate(1); return d }
  if (p === 'semua') return new Date(0)
  d.setDate(d.getDate() - (+p - 1)); return d
}
const waktu = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const due = (o) => o.subtotal + (o.shipping || 0)

export default function Finance({ kit }) {
  const [tab, setTab] = useState(kit.preset === 'atur' ? 'atur' : 'laporan')
  useEffect(() => { if (kit.preset === 'atur') setTab('atur') }, [kit.preset])
  return (
    <>
      <h1>Keuangan</h1>
      <div className="segment" role="group" aria-label="Bagian keuangan">
        <button aria-pressed={tab === 'laporan'} onClick={() => setTab('laporan')}>Uang masuk</button>
        <button aria-pressed={tab === 'atur'} onClick={() => setTab('atur')}>Rekening dan ongkir</button>
      </div>
      {tab === 'laporan' ? <Report kit={kit} /> : <PaySettings kit={kit} />}
    </>
  )
}

function Report({ kit: { db, run, notify, open } }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('bulan')
  const load = useCallback(() => run(db.from('orders').select('id, code, customer_name, status, subtotal, shipping, proof_amount, paid_amount, paid_at, pay_method, created_at').order('created_at', { ascending: false }).limit(1000)).then(setOrders).catch((e) => setError(e.message)), [db, run])
  useEffect(() => { load() }, [load])
  const r = useMemo(() => {
    if (!orders) return null
    const from = since(period)
    const paid = orders.filter((o) => o.paid_at && new Date(o.paid_at) >= from).sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at))
    const good = paid.filter((o) => o.status !== 'batal')
    const sum = (list, f) => list.reduce((s, o) => s + f(o), 0)
    const income = sum(good, (o) => o.paid_amount)
    const goods = sum(good, (o) => Math.min(o.paid_amount, o.subtotal))
    const check = orders.filter((o) => o.status === 'dicek')
    const wait = orders.filter((o) => o.status === 'baru')
    const back = paid.filter((o) => o.status === 'batal')
    const less = orders.filter((o) => ['dibayar', 'dikirim', 'selesai'].includes(o.status) && o.paid_amount < due(o))
    return { paid, good, income, goods, check, wait, back, less, sum }
  }, [orders, period])
  if (!r) return <p className={error ? 'error status' : 'status'}>{error || 'Memuat catatan uang…'}</p>
  const download = () => {
    // Tanda petik di depan mencegah isian pembeli dibaca sebagai rumus oleh Excel.
    const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` }
    const rows = [['Tanggal dibayar', 'Kode', 'Pembeli', 'Dibayar ke', 'Harga barang', 'Ongkos kirim', 'Uang masuk', 'Status'],
      ...r.paid.map((o) => [waktu(o.paid_at), o.code, o.customer_name, o.pay_method, o.subtotal, o.shipping ?? 0, o.paid_amount, o.status === 'batal' ? 'Dibatalkan, kembalikan uang' : STATUS[o.status]])]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((x) => x.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `Uang masuk Bumi Manise ${new Date().toLocaleDateString('sv')}.csv` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    notify('Laporan diunduh')
  }
  return (
    <>
      <div className="chips" role="group" aria-label="Jangka waktu">{PERIODS.map(([k, n]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>{n}</button>)}</div>
      <section className="income" aria-label="Uang masuk">
        <div><span>Uang masuk yang sudah disetujui</span><strong>{rupiah(r.income)}</strong><small>{r.good.length} pesanan dibayar</small></div>
        <dl><div><dt>Harga barang</dt><dd>{rupiah(r.goods)}</dd></div><div><dt>Ongkos kirim dan kelebihan</dt><dd>{rupiah(r.income - r.goods)}</dd></div></dl>
      </section>
      <ul className="money">
        <li><button onClick={() => open('pesanan', 'dicek')}><Icon name="image" /><span><strong>Bukti menunggu dicek</strong><small>{r.check.length} pesanan</small></span><b>{rupiah(r.sum(r.check, (o) => o.proof_amount ?? due(o)))}</b><Icon name="next" size={18} /></button></li>
        <li><button onClick={() => open('pesanan', 'baru')}><Icon name="wallet" /><span><strong>Belum dibayar pembeli</strong><small>{r.wait.length} pesanan</small></span><b>{rupiah(r.sum(r.wait, due))}</b><Icon name="next" size={18} /></button></li>
        {r.less.length > 0 && <li><button onClick={() => open('pesanan', 'kurang')}><Icon name="truck" /><span><strong>Ongkir belum dilunasi</strong><small>{r.less.length} pesanan</small></span><b>{rupiah(r.sum(r.less, (o) => due(o) - o.paid_amount))}</b><Icon name="next" size={18} /></button></li>}
        {r.back.length > 0 && <li><button onClick={() => open('pesanan', 'batal')}><Icon name="alert" /><span><strong>Dibatalkan setelah dibayar</strong><small>{r.back.length} pesanan, kembalikan uangnya</small></span><b className="danger">{rupiah(r.sum(r.back, (o) => o.paid_amount))}</b><Icon name="next" size={18} /></button></li>}
      </ul>
      <section className="block">
        <div className="heading"><h2>Catatan pembayaran</h2>{r.paid.length > 0 && <button className="button outline small" onClick={download}><Icon name="down" size={18} />Unduh Excel</button>}</div>
        {r.paid.length ? <ul className="ledger">{r.paid.map((o) => (
          <li key={o.id}><div><strong>{o.customer_name}</strong><small>{waktu(o.paid_at)}</small><small>{o.code}</small><small>{o.pay_method ? `Ke ${o.pay_method}` : 'Dicatat manual'}</small></div><div><b className={o.status === 'batal' ? 'cut' : ''}>{rupiah(o.paid_amount)}</b><span className={`tag s-${o.status}`}>{STATUS[o.status]}</span></div></li>
        ))}</ul> : <p className="muted">Belum ada pembayaran yang disetujui pada jangka waktu ini.</p>}
      </section>
    </>
  )
}

function PaySettings({ kit: { db, run, change, notify, uploadPhoto, onChanged } }) {
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { run(db.from('store_settings').select('*').eq('id', 1).single()).then(setS).catch((e) => setError(e.message)) }, [db, run])
  if (!s) return <p className="status">{error || 'Memuat pengaturan…'}</p>
  const list = (key, i, k) => (e) => setS({ ...s, [key]: s[key].map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)) })
  const drop = (key, i) => setS({ ...s, [key]: s[key].filter((_, n) => n !== i) })
  const add = (key, row) => setS({ ...s, [key]: [...s[key], row] })
  const upload = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setError('')
    try { const url = await uploadPhoto(file, 1800); setS((x) => ({ ...x, qris_image: url })); notify('Foto siap. Klik Simpan pengaturan.') } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const save = async (e) => {
    e.preventDefault()
    setError('')
    const accounts = s.payment_accounts.map((a) => ({ name: a.name.trim(), number: a.number.trim(), holder: a.holder.trim() })).filter((a) => a.name || a.number || a.holder)
    if (accounts.some((a) => !a.name || !a.holder || a.number.replace(/\D/g, '').length < 5)) return setError('Lengkapi nama bank, nomor, dan nama pemilik di setiap rekening.')
    const zones = s.shipping_zones.filter((z) => z.name.trim() || String(z.price) !== '').map((z) => ({ name: z.name.trim(), price: String(z.price).trim() === '' ? NaN : Math.round(+z.price) }))
    if (zones.some((z) => !z.name || !(z.price >= 0) || z.price > 10000000)) return setError('Lengkapi nama wilayah dan tarifnya. Isi angka saja, misalnya 10000. Untuk gratis ongkir, isi 0.')
    if (new Set(zones.map((z) => z.name)).size < zones.length) return setError('Ada nama wilayah yang sama. Bedakan namanya.')
    setBusy(true)
    try {
      await change(db.from('store_settings').update({ payment_accounts: accounts, payment_info: s.payment_info.trim(), qris_image: s.qris_image, shipping_zones: zones }).eq('id', 1))
      setS((x) => ({ ...x, payment_accounts: accounts, shipping_zones: zones }))
      notify('Pengaturan keuangan tersimpan'); onChanged()
    } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <form className="pay-settings" onSubmit={save} noValidate>
      <fieldset className="block zones"><legend className="sr">Rekening</legend><h2>Rekening dan dompet digital</h2>
        <p className="muted">Pembeli melihat nomor ini di halaman bayar dan bisa menyalinnya. Periksa angkanya baik-baik.</p>
        {s.payment_accounts.map((a, i) => (
          <div key={i} className="account-row"><input value={a.name} onChange={list('payment_accounts', i, 'name')} placeholder="BRI, BCA, DANA" aria-label={`Nama bank ${i + 1}`} /><input value={a.number} onChange={list('payment_accounts', i, 'number')} inputMode="numeric" placeholder="Nomor rekening" aria-label={`Nomor rekening ${i + 1}`} /><input value={a.holder} onChange={list('payment_accounts', i, 'holder')} placeholder="Nama pemilik" aria-label={`Nama pemilik ${i + 1}`} /><button type="button" className="icon-button" onClick={() => drop('payment_accounts', i)} aria-label={`Hapus rekening ${i + 1}`}><Icon name="trash" size={20} /></button></div>
        ))}
        <button type="button" className="button outline small" onClick={() => add('payment_accounts', { name: '', number: '', holder: '' })}><Icon name="plus" size={18} />Tambah rekening</button>
      </fieldset>
      <section className="block zones"><h2>QRIS</h2>
        {s.qris_image && <img className="qris-preview" src={s.qris_image} alt="QRIS toko saat ini" />}
        <div className="field"><label htmlFor="qris">{s.qris_image ? 'Ganti gambar QRIS' : 'Unggah gambar QRIS'}</label><input id="qris" type="file" accept="image/*" onChange={upload} /><span className="muted">Ambil dari aplikasi QRIS Anda. Potong rapi supaya kodenya besar dan jelas.</span></div>
        {s.qris_image && <button type="button" className="link danger" onClick={() => setS({ ...s, qris_image: null })}>Hapus QRIS</button>}
      </section>
      <fieldset className="block zones"><legend className="sr">Tarif ongkos kirim</legend><h2>Tarif ongkos kirim</h2>
        <p className="muted">Pembeli memilih wilayah dan langsung melihat total lengkapnya. Di luar daftar ini, Anda mengisi ongkirnya per pesanan.</p>
        {s.shipping_zones.map((z, i) => (
          <div key={i} className="zone"><input value={z.name} onChange={list('shipping_zones', i, 'name')} placeholder="Kota Ambon" aria-label={`Nama wilayah ${i + 1}`} /><input type="number" min="0" value={z.price} onChange={list('shipping_zones', i, 'price')} placeholder="10000" aria-label={`Tarif wilayah ${i + 1}`} /><button type="button" className="icon-button" aria-label={`Hapus wilayah ${i + 1}`} onClick={() => drop('shipping_zones', i)}><Icon name="trash" size={20} /></button></div>
        ))}
        <button type="button" className="button outline small" onClick={() => add('shipping_zones', { name: '', price: '' })}><Icon name="plus" size={18} />Tambah wilayah</button>
      </fieldset>
      <section className="block"><div className="field"><label htmlFor="payment_info">Catatan pembayaran (boleh kosong)</label><textarea id="payment_info" rows="3" value={s.payment_info} onChange={(e) => setS({ ...s, payment_info: e.target.value })} /><span className="muted">Tampil di bawah nomor rekening. Misalnya: transfer sebelum jam 5 sore dikirim hari ini.</span></div></section>
      <div className="save-bar">{error && <p className="error" role="alert">{error}</p>}<button className="button" disabled={busy}>{busy ? 'Menunggu…' : 'Simpan pengaturan'}</button></div>
    </form>
  )
}
