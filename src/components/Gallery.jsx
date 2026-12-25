import { useRef, useState } from 'react'
import { zoomProps } from '../lib/motion'
import Icon from './Icon'
import { Picture, photosOf } from './Picture'

// Foto digeser dengan jari di HP, atau dipilih dari foto kecil dan tombol panah.
export default function Gallery({ product }) {
  const photos = photosOf(product)
  const [at, setAt] = useState(0)
  const strip = useRef(null)
  if (photos.length < 2) return <Picture product={product} eager {...zoomProps} />
  const show = (i) => {
    const n = (i + photos.length) % photos.length
    strip.current.scrollTo({ left: n * strip.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return (
    <div className="gallery" role="group" aria-label={`Foto ${product.name}`}>
      <div className="gallery-main">
        <div className="strip" ref={strip} tabIndex={0} aria-label="Geser untuk melihat foto lain"
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(at + (e.key === 'ArrowRight' ? 1 : -1)) } }}
          onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {photos.map((url, i) => <Picture key={url} product={{ name: `${product.name}, foto ${i + 1}`, image_url: url }} eager={i === 0} data-on={i === at || undefined} {...zoomProps} />)}
        </div>
        <button className="arrow prev" onClick={() => show(at - 1)} aria-label="Foto sebelumnya"><Icon name="back" size={20} /></button>
        <button className="arrow" onClick={() => show(at + 1)} aria-label="Foto berikutnya"><Icon name="back" size={20} /></button>
        <span className="counter" aria-live="polite">{at + 1}/{photos.length}</span>
      </div>
      <div className="thumbs">{photos.map((url, i) => <button key={url} onClick={() => show(i)} aria-label={`Lihat foto ${i + 1}`} aria-current={i === at ? 'true' : undefined}><img src={url} alt="" loading="lazy" /></button>)}</div>
    </div>
  )
}
