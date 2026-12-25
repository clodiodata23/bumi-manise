import { useEffect, useRef, useState } from 'react'
import { Stepper, useStore } from '../App'
import { flyToCart } from '../lib/motion'
import { go, rupiah } from '../lib/util'
import { Picture } from './Picture'
import Icon from './Icon'

export function Sizes({ product, value, onChange, name }) {
  return (
    <fieldset className="sizes">
      <legend>Ukuran</legend>
      {product.sizes.map((s) => (
        <label key={s}><input type="radio" name={name} checked={value === s} onChange={() => onChange(s)} /><span>{s}</span></label>
      ))}
    </fieldset>
  )
}

// Panel dari bawah layar untuk memilih ukuran dan jumlah.
export default function BuySheet({ product, mode, startQty = 1, onClose }) {
  const { add } = useStore()
  const ref = useRef(null)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(startQty)
  useEffect(() => { if (!ref.current.open) ref.current.showModal() }, [])
  const confirm = () => {
    if (mode === 'cart') flyToCart(ref.current.querySelector('.picture'))
    add(product, size, qty, mode === 'cart')
    onClose()
    if (mode === 'buy') go('/pesan')
  }
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={`Pilih ukuran ${product.name}`}>
      <div className="sheet-body">
        <div className="sheet-head">
          <Picture product={product} />
          <div><p>{product.name}</p><strong>{rupiah(product.price)}</strong><span className="muted">Stok {product.stock}</span></div>
          <button className="icon-button" onClick={onClose} aria-label="Tutup"><Icon name="close" /></button>
        </div>
        <Sizes product={product} value={size} onChange={setSize} name="ukuran-panel" />
        <div className="sheet-qty"><span>Jumlah</span><Stepper value={qty} max={Math.min(product.stock, 99)} onChange={setQty} name={product.name} /></div>
        <button className="button wide" disabled={!size} onClick={confirm}>{!size ? 'Pilih ukuran dulu' : mode === 'buy' ? 'Beli sekarang' : 'Masukkan keranjang'}</button>
      </div>
    </dialog>
  )
}
