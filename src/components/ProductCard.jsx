import { useStore } from '../App'
import { rupiah } from '../lib/util'
import { Picture } from './Art'
import Icon from './Icon'

export default function ProductCard({ product }) {
  const { add, choose } = useStore()
  const sold = product.stock < 1
  const pick = product.sizes.length > 0
  return (
    <article className={sold ? 'card sold' : 'card'}>
      <a href={`#/produk/${product.slug}`}>
        <Picture product={product} />
        <h3>{product.name}</h3>
      </a>
      <strong className="card-price">{rupiah(product.price)}</strong>
      <div className="card-row">
        {sold ? <span className="tag grey">Stok habis</span>
          : product.stock <= 10 ? <span className="tag red">Tersisa {product.stock}</span>
          : <span className="muted">{product.material || `Stok ${product.stock}`}</span>}
        <button className="add" disabled={sold} onClick={() => (pick ? choose(product, 'cart') : add(product))}
          aria-label={pick ? `Pilih ukuran ${product.name}` : `Tambah ${product.name} ke keranjang`}>
          <Icon name="plus" size={20} />
        </button>
      </div>
    </article>
  )
}
