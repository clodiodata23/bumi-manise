import { useState } from 'react'
import { NotFound, Stepper, useStore } from '../App'
import { Picture } from '../components/Art'
import ProductCard from '../components/ProductCard'
import { categoryName, go, rupiah } from '../lib/util'

export default function Product({ slug }) {
  const { products, add } = useStore()
  const product = products.find((p) => p.slug === slug)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [warn, setWarn] = useState(false)
  if (!product) return <NotFound />

  const needsSize = product.sizes.length > 0
  const sold = product.stock < 1
  const buy = (direct) => {
    if (needsSize && !size) {
      setWarn(true)
      document.getElementById('ukuran')?.scrollIntoView({ block: 'center' })
      return
    }
    add(product, size, qty, !direct)
    if (direct) go('/pesan')
  }
  const related = products.filter((p) => p.id !== product.id)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category)).slice(0, 4)

  return (
    <div className="wrap section first">
      <nav className="crumbs" aria-label="Lokasi halaman">
        <a href="#/produk">Produk</a><span aria-hidden="true">/</span>
        <a href={`#/produk?kategori=${product.category}`}>{categoryName(product.category)}</a>
      </nav>
      <div className="detail">
        <Picture product={product} eager />
        <div className="detail-info">
          <h1>{product.name}</h1>
          <p className="price">{rupiah(product.price)}</p>
          <p>{product.description}</p>
          {needsSize && (
            <fieldset id="ukuran" className="sizes">
              <legend>Ukuran</legend>
              {product.sizes.map((s) => (
                <label key={s}><input type="radio" name="ukuran" checked={size === s} onChange={() => { setSize(s); setWarn(false) }} /><span>{s}</span></label>
              ))}
              {warn && <p className="error" role="alert">Pilih ukuran dulu.</p>}
            </fieldset>
          )}
          {!sold && (
            <div className="qty-row">
              <Stepper value={qty} max={Math.min(product.stock, 99)} onChange={setQty} name={product.name} />
              <span className="muted">{product.stock <= 5 ? `Tinggal ${product.stock}` : `Stok ${product.stock}`}</span>
            </div>
          )}
          <div className="buybar">
            {sold ? <button className="button wide" disabled>Stok habis</button> : (
              <>
                <button className="button outline" onClick={() => buy(false)}>Tambah ke keranjang</button>
                <button className="button" onClick={() => buy(true)}>Beli sekarang</button>
              </>
            )}
          </div>
          <dl className="facts">
            {product.material && <div><dt>Bahan</dt><dd>{product.material}</dd></div>}
            {product.care && <div><dt>Perawatan</dt><dd>{product.care}</dd></div>}
            <div><dt>Pengiriman</dt><dd>Ongkos kirim dikabari penjual lewat WhatsApp sebelum Anda membayar.</dd></div>
          </dl>
        </div>
      </div>
      {related.length > 0 && (
        <section className="section" aria-labelledby="lainnya">
          <h2 id="lainnya">Produk lainnya</h2>
          <div className="grid">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  )
}
