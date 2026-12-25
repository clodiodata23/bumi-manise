import { useStore } from '../App'
import { flyToCart } from '../lib/motion'
import { rupiah } from '../lib/util'
import { Picture } from './Picture'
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
      {(sold || product.stock <= 10) && <span className={sold ? 'tag grey' : 'tag red'}>{sold ? 'Stok habis' : `Tersisa ${product.stock}`}</span>}
      <button className="add" disabled={sold} onClick={(e) => { if (pick) return choose(product, 'cart'); flyToCart(e.currentTarget.parentNode.querySelector('.picture')); add(product) }}
        aria-label={pick ? `Pilih ukuran ${product.name}` : `Tambah ${product.name} ke keranjang`}>
        <Icon name="plus" size={22} />
      </button>
    </article>
  )
}
