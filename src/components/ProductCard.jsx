import { useStore } from '../App'
import { flyToCart } from '../lib/motion'
import { rupiah } from '../lib/util'
import Icon from './Icon'
import { Picture } from './Picture'

export function Heart({ product }) {
  const { favorites, toggleFavorite } = useStore()
  const on = favorites.includes(product.id)
  return (
    <button className={on ? 'heart on' : 'heart'} aria-pressed={on} aria-label={`Favorit ${product.name}`}
      onClick={(e) => { toggleFavorite(product.id); if (!on) e.currentTarget.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 260) }}>
      <Icon name="heart" size={18} />
    </button>
  )
}

export function AddButton({ product, children }) {
  const { add, choose } = useStore()
  const pick = product.sizes.length > 0
  return (
    <button className={children ? 'button soft small' : 'add'} disabled={product.stock < 1}
      aria-label={pick ? `Pilih ukuran ${product.name}` : `Tambah ${product.name} ke keranjang`}
      onClick={(e) => { if (pick) return choose(product, 'cart'); flyToCart(e.currentTarget.closest('.card, .row-item').querySelector('.picture')); add(product) }}>
      <Icon name="plus" size={18} />{children}
    </button>
  )
}

export default function ProductCard({ product }) {
  const sold = product.stock < 1
  return (
    <article className={sold ? 'card sold' : 'card'}>
      <a href={`#/produk/${product.slug}`}><Picture product={product} /><h3>{product.name}</h3></a>
      <Heart product={product} />
      <p className="card-sub">{sold ? 'Stok habis' : product.stock <= 10 ? `Tersisa ${product.stock}` : product.material}</p>
      <div className="card-row"><strong>{rupiah(product.price)}</strong><AddButton product={product} /></div>
    </article>
  )
}
