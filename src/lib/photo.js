// Foto diperkecil di browser sebelum dikirim, supaya cepat dan hemat kuota.
export async function shrink(file, max = 1200) {
  let img
  try { img = await createImageBitmap(file) } catch { throw new Error('Foto tidak bisa dibaca. Pakai file JPG, PNG, atau WebP.') }
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.84))
  if (!blob) throw new Error('Foto tidak bisa dibaca. Pakai file JPG, PNG, atau WebP.')
  return blob
}
