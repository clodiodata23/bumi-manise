import { useStore } from '../App'
import { go, rupiah } from '../lib/util'
import { Picture } from './Art'
import Icon from './Icon'

export default function ProductCard({ product }) {
  const { add } = useStore()
  const sold = product.stock < 1
  const pick = product.sizes.length > 0
  return (
    <article className="card">
      <a href={`#/produk/${product.slug}`}>
        <Picture product={product} />
        <h3>{product.name}</h3>
      </a>
      <div className="card-row">
        <div>
          <strong>{rupiah(product.price)}</strong>
          <span className="muted">{sold ? 'Stok habis' : pick ? `Ukuran ${product.sizes[0]} sampai ${product.sizes.at(-1)}` : product.material}</span>
        </div>
        <button className="add" disabled={sold} onClick={() => (pick ? go(`/produk/${product.slug}`) : add(product))}
          aria-label={pick ? `Pilih ukuran ${product.name}` : `Tambah ${product.name} ke keranjang`}>
          <Icon name="plus" />
        </button>
      </div>
    </article>
  )
}
