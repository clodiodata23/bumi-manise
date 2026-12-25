// Akses Supabase untuk halaman toko. Sengaja memakai fetch biasa supaya ringan;
// pustaka supabase-js hanya dimuat di halaman admin.
// Kunci "publishable" memang boleh terlihat publik: yang menjaga data adalah aturan RLS di database.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://hxaasahwfcwmjhdcgrbh.supabase.co'
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_NSGaJ2ltLiB74SOJCn36Og_YUW0HzzE'
export const DEMO = import.meta.env.VITE_DEMO === '1'
let demoOrder = null

const OFFLINE = 'Tidak bisa terhubung ke toko. Periksa internet Anda lalu coba lagi.'

async function call(path, options = {}) {
  let res
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    })
  } catch {
    throw new Error(OFFLINE)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    // P0001 = pesan yang kita tulis sendiri di database, aman ditampilkan ke pembeli
    throw new Error(body?.code === 'P0001' ? body.message : 'Toko sedang bermasalah. Coba lagi sebentar lagi.')
  }
  return body
}

export async function loadStore() {
  if (DEMO) {
    const { default: rows } = await import('./contoh.json')
    return { products: rows.map((p) => ({ ...p, id: p.slug })), settings: { whatsapp: '', payment_info: '', payment_accounts: [{ name: 'Bank contoh', number: '0000 0000 0000', holder: 'Nama pemilik' }], announcement: '', address: '', instagram: '', hero_image: null, qris_image: null, shipping_zones: [{ name: 'Kota Ambon', price: 10000 }, { name: 'Maluku lainnya', price: 35000 }] } }
  }
  const [products, settings] = await Promise.all([
    call('products?select=*&active=is.true&order=featured.desc,created_at.desc,name.asc'),
    call('store_settings?select=*&id=eq.1'),
  ])
  return { products, settings: settings[0] || {} }
}

export async function createOrder(customer, lines) {
  if (DEMO) {
    const shipping = { 'Kota Ambon': 10000, 'Maluku lainnya': 35000 }[customer.zone] ?? null
    demoOrder = { code: 'BM-CONTOH0001', status: 'baru', shipping, tracking_no: '', payment_note: '', created_at: Date.now(), subtotal: lines.reduce((s, l) => s + l.product.price * l.qty, 0), items: lines.map((l) => ({ name: l.product.name, size: l.size, qty: l.qty, price: l.product.price })) }
    return demoOrder
  }
  return call('rpc/create_order', {
    method: 'POST',
    body: JSON.stringify({
      customer,
      items: lines.map((l) => ({ product_id: l.product.id, size: l.size, qty: l.qty })),
    }),
  })
}

export async function trackOrder(code, phone) {
  if (DEMO) return demoOrder
  return call('rpc/track_order', { method: 'POST', body: JSON.stringify({ p_code: code, p_phone: phone }) })
}

// Bukti bayar masuk ke tempat tertutup yang hanya bisa dibuka admin.
export async function sendProof(code, phone, blob, method = '') {
  if (DEMO) { demoOrder = { ...demoOrder, status: 'dicek', proof_at: Date.now() }; return }
  const path = `${code}/${crypto.randomUUID()}.jpg`
  let res
  try {
    res = await fetch(`${SUPABASE_URL}/storage/v1/object/bukti/${path}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'image/jpeg' }, body: blob })
  } catch { throw new Error(OFFLINE) }
  if (!res.ok) throw new Error('Bukti belum bisa dikirim. Muat ulang halaman lalu coba lagi.')
  await call('rpc/submit_proof', { method: 'POST', body: JSON.stringify({ p_code: code, p_phone: phone, p_path: path, p_method: method }) })
}
