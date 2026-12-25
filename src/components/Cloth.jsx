import { useEffect, useRef, useState } from 'react'
import { AmbientLight, CanvasTexture, Color, DirectionalLight, DoubleSide, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, Vector2, WebGLRenderer } from 'three'

// Kain tenun 3D untuk halaman masuk admin. Motifnya digambar sendiri dengan kode.
const W = 1024
function weave() {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: W })
  const x = c.getContext('2d')
  x.fillStyle = '#0a4a2c'; x.fillRect(0, 0, W, W)
  const band = (y, h, color) => { x.fillStyle = color; x.fillRect(0, y, W, h) }
  const diamond = (cx, cy, r, color) => { x.fillStyle = color; for (let i = -r; i <= r; i += 6) { const w = r - Math.abs(i); x.fillRect(cx - w, cy + i, w * 2, 6) } }
  for (let y = 0; y < W; y += 512) {
    band(y + 18, 6, '#c9973f'); band(y + 32, 3, '#c9973f')
    band(y + 60, 150, '#06331e')
    for (let i = 0; i < 8; i++) { const cx = i * 128 + 64; diamond(cx, y + 135, 60, '#c9973f'); diamond(cx, y + 135, 44, '#06331e'); diamond(cx, y + 135, 28, '#efe3c6'); diamond(cx, y + 135, 12, '#8e2f25'); diamond(cx + 64, y + 135, 16, '#8e2f25') }
    band(y + 236, 3, '#c9973f'); band(y + 246, 6, '#c9973f')
    band(y + 300, 84, '#7d2a21')
    for (let i = 0; i < 16; i++) { diamond(i * 64 + 32, y + 342, 24, '#efe3c6'); diamond(i * 64 + 32, y + 342, 12, '#7d2a21') }
    band(y + 412, 6, '#c9973f')
    for (let i = 0; i < 32; i++) diamond(i * 32 + 16, y + 456, 6, '#c9973f')
  }
  for (let i = 0; i < W; i += 4) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(i, 0, 1, W); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, i, W, 1) }
  return c
}
function threads() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
  const x = c.getContext('2d')
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#555'; x.fillRect(i * 4, j * 4, 3, 3) }
  return c
}

export default function Cloth() {
  const box = useRef(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const el = box.current
    let gl
    try { gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }) } catch { return } // tanpa 3D, latar hijau tetap tampil
    gl.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    el.append(gl.domElement)
    const scene = new Scene()
    const cam = new PerspectiveCamera(34, 1, 0.1, 50)
    const map = new CanvasTexture(weave()); map.colorSpace = SRGBColorSpace; map.anisotropy = 8
    const bump = new CanvasTexture(threads()); bump.wrapS = bump.wrapT = RepeatWrapping; bump.repeat.set(14, 14)
    const mat = new MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.1, roughness: 0.82, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new Color('#e8c98a'), side: DoubleSide })
    const seg = innerWidth < 760 ? 64 : 96 // lebih ringan di HP
    const geo = new PlaneGeometry(9, 9, seg, seg)
    const cloth = new Mesh(geo, mat)
    cloth.rotation.set(-0.42, 0.12, -0.34)
    scene.add(cloth, new AmbientLight('#cfe3d4', 0.85))
    const sun = new DirectionalLight('#ffedcc', 3.1); sun.position.set(-4, 3.2, 3.4); scene.add(sun)
    const rim = new DirectionalLight('#7fc7a2', 0.8); rim.position.set(5, -2, 2); scene.add(rim)

    const pos = geo.attributes.position
    const nor = geo.attributes.normal
    const base = pos.array.slice()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ray = new Raycaster()
    const mouse = new Vector2(9, 9)
    const touch = { x: 0, y: 0, power: 0, aim: 0 }
    const flat = new Mesh(new PlaneGeometry(9, 9)); flat.rotation.copy(cloth.rotation); flat.updateMatrixWorld()
    const wave = (px, py, t) => {
      const d2 = (px - touch.x) ** 2 + (py - touch.y) ** 2
      return 0.34 * Math.sin(px * 0.85 + py * 0.35 + t * 0.55) + 0.17 * Math.sin(px * 1.9 - py * 0.75 + t * 0.8) + 0.07 * Math.sin(px * 3.6 + py * 1.9 - t * 1.05) + touch.power * 0.55 * Math.exp(-d2 * 0.9)
    }
    const draw = (t) => {
      const p = pos.array, n = nor.array, e = 0.02
      for (let i = 0; i < p.length; i += 3) {
        const X = base[i], Y = base[i + 1], z = wave(X, Y, t)
        const dx = (wave(X + e, Y, t) - z) / e, dy = (wave(X, Y + e, t) - z) / e, l = Math.hypot(dx, dy, 1)
        p[i + 2] = z; n[i] = -dx / l; n[i + 1] = -dy / l; n[i + 2] = 1 / l
      }
      pos.needsUpdate = nor.needsUpdate = true
      gl.render(scene, cam)
    }
    let time = 2, last = 0, id = 0
    const loop = (now) => {
      id = requestAnimationFrame(loop)
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      if (document.hidden) return
      time += dt
      touch.power += (touch.aim - touch.power) * Math.min(1, dt * 3.5)
      if (touch.aim) {
        ray.setFromCamera(mouse, cam)
        const hit = ray.intersectObject(flat)[0]
        if (hit) { const q = flat.worldToLocal(hit.point.clone()); touch.x += (q.x - touch.x) * Math.min(1, dt * 5); touch.y += (q.y - touch.y) * Math.min(1, dt * 5) }
      }
      draw(time)
    }
    const size = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      gl.setSize(w, h, false)
      cam.aspect = w / h
      cam.position.set(0, 0, w > h * 1.3 ? 5.6 : 6.4)
      cam.updateProjectionMatrix()
      draw(time)
    }
    const move = (e) => { const b = el.getBoundingClientRect(); mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); touch.aim = 1 }
    const leave = () => { touch.aim = 0 }
    const ro = new ResizeObserver(size); ro.observe(el)
    size(); setReady(true)
    if (!still) { id = requestAnimationFrame(loop); el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave) }
    return () => {
      cancelAnimationFrame(id); ro.disconnect(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave)
      geo.dispose(); flat.geometry.dispose(); flat.material.dispose(); mat.dispose(); map.dispose(); bump.dispose(); gl.dispose(); gl.domElement.remove()
    }
  }, [])
  return <div ref={box} className={ready ? 'cloth on' : 'cloth'} aria-hidden="true" />
}
