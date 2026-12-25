// Semua gerakan toko ada di sini, tanpa pustaka tambahan,
// dan dimatikan untuk orang yang memilih "kurangi gerakan" di perangkatnya.
const query = matchMedia('(prefers-reduced-motion: reduce)')
export const calm = () => query.matches

const visible = (el) => el && el.getBoundingClientRect().width > 0
const cartIcon = () => [...document.querySelectorAll('.tabbar button i, .cart-button')].find(visible)

// Gambar produk terbang ke ikon keranjang.
export function flyToCart(picture) {
  const target = cartIcon()
  navigator.vibrate?.(12)
  if (calm() || !visible(picture) || !target) return
  const a = picture.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const size = Math.min(a.width, 150)
  const x = a.left + (a.width - size) / 2
  const y = a.top + (a.height - size) / 2
  const ghost = picture.cloneNode(true)
  ghost.setAttribute('aria-hidden', 'true')
  ghost.classList.add('ghost')
  Object.assign(ghost.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` })
  document.body.append(ghost)
  const dx = b.left + b.width / 2 - (x + size / 2)
  const dy = b.top + b.height / 2 - (y + size / 2)
  const lift = Math.min(dy, 0) * 0.5 - 90
  const flight = ghost.animate([
    { transform: 'none', opacity: 1, easing: 'ease-out' },
    { transform: `translate(${dx * 0.45}px, ${lift}px) scale(.7)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
    { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.7 },
  ], { duration: 640 })
  const end = () => { ghost.remove(); bump(target) }
  flight.onfinish = end
  flight.oncancel = () => ghost.remove()
}
const bump = (el) => el.isConnected && el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 380 })

// Kartu muncul berurutan saat digulir. Kalau pengamat gagal, kartu tetap terlihat.
export function reveal(root) {
  if (calm() || !root || !('IntersectionObserver' in window)) return () => {}
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      io.unobserve(e.target)
      e.target.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }],
        { duration: 600, delay: i * 80, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' })
    })
  })
  root.querySelectorAll('.card, .story, .shortcuts a, .steps li').forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight) io.observe(el)
  })
  return () => io.disconnect()
}

// Mouse di atas foto produk memperbesar bagian yang ditunjuk.
export const zoomProps = {
  onPointerMove: (e) => {
    if (e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect()
    const el = e.currentTarget.firstElementChild
    el.style.transformOrigin = `${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`
    el.style.transform = 'scale(1.7)'
  },
  onPointerLeave: (e) => { e.currentTarget.firstElementChild.style.transform = '' },
}
