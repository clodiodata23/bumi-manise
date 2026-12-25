// Siapa yang sedang masuk di perangkat ini. Hanya untuk tampilan:
// izin yang sebenarnya selalu diperiksa database.
import { DEMO, SUPABASE_URL } from './config'

const TOKEN = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* penyimpanan browser dimatikan */ } }
const open = () => import('./db').then((m) => m.db)
let demo = null

const known = (id) => { const k = get('bm-pengelola'); return k?.id === id ? k : null }

export function account() {
  if (DEMO) return demo
  const u = get(TOKEN)?.user
  if (!u) return null
  return { id: u.id, email: u.email || '', name: u.user_metadata?.full_name || u.user_metadata?.name || '', google: !!u.app_metadata?.providers?.includes('google'), admin: known(u.id)?.admin === true, checked: !!known(u.id) }
}
export const changed = () => dispatchEvent(new Event('bm-akun'))
export const markAdmin = (id, admin) => { set('bm-pengelola', id ? { id, admin } : null); changed() }
// Untuk yang sudah masuk tetapi perangkat ini belum tahu apakah dia pengelola.
export async function checkAdmin() {
  const me = account()
  if (DEMO || !me || me.checked) return
  try { const { data, error } = await (await open()).rpc('am_i_admin'); if (!error) markAdmin(me.id, !!data) } catch { /* dicoba lagi saat toko dibuka berikutnya */ }
}

// Admin yang lama tidak aktif dikeluarkan sendiri.
export const IDLE = 60 * 60 * 1000
export const touch = () => set('bm-aktif', Date.now())
export const idleTooLong = () => { const t = get('bm-aktif'); return !!t && Date.now() - t > IDLE }

export async function token() {
  if (DEMO || !account()) return null
  const { data } = await (await open()).auth.getSession()
  changed()
  return data.session?.access_token || null
}

// Google menolak dibuka dari dalam aplikasi seperti Instagram dan Facebook.
export const insideApp = () => /Instagram|FBAN|FBAV|FB_IAB|Line\/|musical_ly|BytedanceWebview|TikTok/i.test(navigator.userAgent)

export async function signInGoogle(next = '/akun') {
  if (DEMO) { demo = { id: 'contoh', email: 'pembeli@contoh.com', name: 'Pembeli Contoh', google: true, admin: false }; changed(); location.hash = next; return }
  set('bm-lanjut', next)
  let error
  try { ({ error } = await (await open()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } })) } catch (e) { error = e }
  if (error) throw new Error('Belum bisa membuka Google. Periksa internet lalu coba lagi.')
}

export async function signOut() {
  if (!DEMO) {
    try { await (await open()).auth.signOut({ scope: 'local' }) } catch { /* tetap keluar di perangkat ini */ }
    set(TOKEN, null); set('bm-pengelola', null); set('bm-aktif', null)
    // Data pribadi tidak ditinggal untuk pemakai HP berikutnya.
    set('bm-alamat', null); set('bm-pesanan', (get('bm-pesanan') || []).filter((o) => !o.own))
  }
  demo = null
}

async function finish(code) {
  const db = await open()
  const { data, error } = await db.auth.exchangeCodeForSession(code)
  if (error) throw error
  const [admin, orders] = await Promise.all([db.rpc('am_i_admin'), db.rpc('my_orders')])
  touch()
  if (!admin.error) set('bm-pengelola', { id: data.session.user.id, admin: !!admin.data })
  if (orders.data?.length) {
    const mine = orders.data.map((o) => ({ code: o.code, phone: o.phone, total: o.total, at: +new Date(o.created_at), items: o.items || [], own: true }))
    const codes = new Set(mine.map((o) => o.code))
    set('bm-pesanan', [...mine, ...(get('bm-pesanan') || []).filter((o) => !codes.has(o.code))].sort((a, b) => b.at - a.at).slice(0, 20))
  }
}

// Kembali dari halaman Google: alamat dibersihkan dulu, lalu pembeli dibawa ke halaman tadi.
function takeReturn() {
  const q = new URLSearchParams(location.search)
  const h = /^#(error|access_token)=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : new URLSearchParams()
  const code = q.get('code')
  const bad = q.get('error') || h.get('error')
  if (!code && !bad) return null
  const next = get('bm-lanjut') || '/akun'
  set('bm-lanjut', null)
  history.replaceState(null, '', `${location.pathname}#${next}`)
  if (bad) return Promise.resolve(bad === 'access_denied' ? 'Masuk dengan Google dibatalkan.' : 'Google belum bisa memproses. Coba lagi.')
  return finish(code).then(() => '', () => 'Belum berhasil masuk. Coba sekali lagi.')
}
export const returning = takeReturn()
