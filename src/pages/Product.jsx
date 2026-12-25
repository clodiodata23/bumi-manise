import { useState } from 'react'
import { NotFound, Stepper, useStore } from '../App'
import { Sizes } from '../components/BuySheet'
import Icon from '../components/Icon'
import Gallery from '../components/Gallery'
import { payWays } from '../components/Payment'
import { Picture } from '../components/Picture'
import { AddButton, Heart } from '../components/ProductCard'
import { flyToCart } from '../lib/motion'
import { categoryName, go, rupiah, waLink } from '../lib/util'

export default function Product({ slug }) {
  const { products, settings, add, choose } = useStore()
  const product = products.find((p) => p.slug === slug)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  if (!product) return <NotFound />

  const needsSize = product.sizes.length > 0
  const sold = product.stock < 1
  const wa = waLink(settings.whatsapp, `Halo Bumi Manise, saya mau bertanya tentang ${product.name}.`)
  const ship = (settings.shipping_zones || []).map((z) => z.price)
  const ways = payWays(settings).map((w) => w.name)
  const buy = (mode) => {
    if (needsSize && !size) return choose(product, mode, qty)
    if (mode === 'cart') flyToCart(document.querySelector('.picture-box [data-on]') || document.querySelector('.picture-box .picture'))
    add(product, size, qty, mode === 'cart')
    if (mode === 'buy') go('/pesan')
  }
  const related = products.filter((p) => p.id !== product.id && p.stock > 0)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category)).slice(0, 4)
  return (
    <div className="wrap product-page">
      <div className="detail">
        <div className="picture-box"><Gallery product={product} /><Heart product={product} /></div>
        <div className="detail-info">
          <div><h1>{product.name}</h1><p className="muted">{categoryName(product.category)}{product.material && `, ${product.material.toLowerCase()}`}</p></div>
          <p className="price">{rupiah(product.price)}</p>
          <ul className="facts-row">
            <li><Icon name="box" size={18} />{sold ? 'Stok habis' : product.stock <= 10 ? `Tersisa ${product.stock}` : `Stok ${product.stock}`}</li>
            {ship.length > 0 && <li><Icon name="truck" size={18} />Ongkir mulai {rupiah(Math.min(...ship))}</li>}
            {ways.length > 0 && <li><Icon name="wallet" size={18} />{ways.includes('QRIS') ? (ways.length > 1 ? 'QRIS atau transfer' : 'Bayar QRIS') : 'Transfer bank'}</li>}
          </ul>
          {product.description && <p className="desc">{product.description}</p>}
          {!sold && <div className="choice">
            {needsSize && <Sizes product={product} value={size} onChange={setSize} name="ukuran" />}
            <div className="sheet-qty"><span>Jumlah</span><Stepper value={qty} max={Math.min(product.stock, 99)} onChange={setQty} name={product.name} /></div>
          </div>}
          <div className="buybar">
            <div className="buybar-text"><strong>{rupiah(product.price * qty)}</strong><span>{needsSize ? (size ? `Ukuran ${size}, ${qty} barang` : 'Belum pilih ukuran') : `${qty} barang`}</span></div>
            {sold ? <button className="button" disabled>Stok habis</button> : <>
              <button className="button outline" onClick={() => buy('cart')} aria-label="Tambah ke keranjang"><Icon name="bag" size={20} /><span>Keranjang</span></button>
              <button className="button" onClick={() => buy('buy')}>Beli sekarang</button>
            </>}
          </div>
          {product.care && <details className="more"><summary>Cara merawat</summary><p>{product.care}</p></details>}
          {wa && <a className="ask" href={wa} target="_blank" rel="noreferrer"><Icon name="chat" size={20} /><span>Tanya penjual lewat WhatsApp</span><Icon name="next" size={18} /></a>}
        </div>
      </div>
      {related.length > 0 && (
        <section aria-labelledby="lainnya"><h2 id="lainnya">Cocok dengan ini</h2>
          <ul className="row-list">{related.map((p) => (
            <li key={p.id} className="row-item"><a href={`#/produk/${p.slug}`}><Picture product={p} /><span><strong>{p.name}</strong><small>{p.material}</small><b>{rupiah(p.price)}</b></span></a><AddButton product={p}>Tambah</AddButton></li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}
