import { useState } from 'react'
import { NotFound, Stepper, useStore } from '../App'
import { Picture } from '../components/Picture'
import { Sizes } from '../components/BuySheet'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { flyToCart, zoomProps } from '../lib/motion'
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
  const buy = (mode) => {
    if (needsSize && !size) return choose(product, mode, qty)
    if (mode === 'cart') flyToCart(document.querySelector('.detail > .picture'))
    add(product, size, qty, mode === 'cart')
    if (mode === 'buy') go('/pesan')
  }
  const related = products.filter((p) => p.id !== product.id)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category)).slice(0, 5)

  return (
    <div className="wrap product-page">
      <nav className="crumbs" aria-label="Lokasi halaman">
        <a href="#/produk">Produk</a><Icon name="next" size={16} />
        <a href={`#/produk?kategori=${product.category}`}>{categoryName(product.category)}</a>
      </nav>
      <div className="detail">
        <Picture product={product} eager {...zoomProps} />
        <div className="detail-info">
          <section className="block">
            <div className="title-row"><h1>{product.name}</h1><p className="price">{rupiah(product.price)}</p></div>
            <p className="chips-row">
              <span className="tag">{categoryName(product.category)}</span>
              {sold ? <span className="tag grey">Stok habis</span> : product.stock <= 10 ? <span className="tag red">Tersisa {product.stock}</span> : <span className="tag">Stok {product.stock}</span>}
            </p>
            {product.description && <p className="desc">{product.description}</p>}
          </section>
          {!sold && (
            <section className="block">
              {needsSize && <Sizes product={product} value={size} onChange={setSize} name="ukuran" />}
              <div className="sheet-qty"><span>Jumlah</span><Stepper value={qty} max={Math.min(product.stock, 99)} onChange={setQty} name={product.name} /></div>
            </section>
          )}
          <div className="buybar">
            {wa && <a className="button outline chat" href={wa} target="_blank" rel="noreferrer" aria-label="Tanya penjual lewat WhatsApp"><Icon name="chat" /></a>}
            {sold ? <button className="button" disabled>Stok habis</button> : (
              <>
                <button className="button outline" onClick={() => buy('cart')} aria-label="Tambah ke keranjang"><Icon name="plus" size={18} />Keranjang</button>
                <button className="button" onClick={() => buy('buy')}>Beli sekarang</button>
              </>
            )}
          </div>
          <section className="block">
            <h2>Rincian</h2>
            <dl className="facts">
              {product.material && <div><dt>Bahan</dt><dd>{product.material}</dd></div>}
              {product.care && <div><dt>Perawatan</dt><dd>{product.care}</dd></div>}
              <div><dt>Pengiriman</dt><dd>Ongkos kirim terlihat sebelum Anda membayar.</dd></div>
            </dl>
          </section>
        </div>
      </div>
      {related.length > 0 && (
        <section className="related" aria-labelledby="lainnya">
          <h2 id="lainnya">Produk lainnya</h2>
          <div className="grid">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  )
}
