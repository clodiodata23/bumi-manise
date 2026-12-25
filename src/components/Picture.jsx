import mark from '../assets/mark.webp'

export const photosOf = (p) => (p.images?.length ? p.images : p.image_url ? [p.image_url] : [])

export function Picture({ product, eager, ...rest }) {
  return (
    <div className={product.image_url ? 'picture' : 'picture blank'} {...rest}>
      {product.image_url
        ? <img src={product.image_url} alt={product.name} loading={eager ? 'eager' : 'lazy'} />
        : <img src={mark} alt="" />}
    </div>
  )
}
