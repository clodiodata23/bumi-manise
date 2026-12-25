import { useId } from 'react'

// Gambar pengganti untuk produk yang belum punya foto. Gaya datar mengikuti logo.
const TONES = {
  hutan: ['#09482a', '#063219', '#3f7d4f'],
  daun: ['#6caa32', '#4c8420', '#a9d07c'],
  emas: ['#e7a62d', '#b97a12', '#f6d28a'],
  cengkeh: ['#ac3e33', '#7f2820', '#dc8a7e'],
  laut: ['#117e86', '#0a5b62', '#6fb9bd'],
  krem: ['#e9d5ab', '#c4a76b', '#f9efdb'],
}
const LEAF = 'M0 22C-3 8 6-6 30-10 32 12 20 24 4 20Z'

const DRAW = {
  shirt: (m, d, l) => (
    <>
      <path d="M70 34 30 54 14 96l28 12 10-14v82h96V94l10 14 28-12-16-42-40-20-30 14Z" fill={m} />
      <path d="M52 94v82h10V84ZM148 94v82h-10V84Z" fill={d} opacity=".55" />
      <path d="M70 34l30 14-14 24-22-28ZM130 34l-30 14 14 24 22-28Z" fill={l} />
      <path d="M100 48v128" stroke={d} strokeWidth="2.5" />
      {[78, 102, 126, 150].map((y) => <circle key={y} cx="106" cy={y} r="3" fill="#f9efdb" />)}
      <path d="M116 92h22v22l-11 6-11-6Z" fill={l} />
    </>
  ),
  tee: (m, d, l) => (
    <>
      <path d="M72 32 28 52 12 92l30 14 10-12v82h96V94l10 12 30-14-16-40-44-20c-8 14-48 14-56 0Z" fill={m} />
      <path d="M52 94v82h10V84ZM148 94v82h-10V84Z" fill={d} opacity=".5" />
      <path d="M72 32c8 14 48 14 56 0l8 4c-12 22-60 22-72 0Z" fill={l} />
      <g transform="translate(88 100)"><path d={LEAF} fill="#f9efdb" /><path d="M-5 28C6 14 14 4 24-3" stroke={m} strokeWidth="2.5" fill="none" /></g>
    </>
  ),
  tote: (m, d, l) => (
    <>
      <path d="M68 76V52c0-40 64-40 64 0v24" fill="none" stroke={d} strokeWidth="9" />
      <path d="M38 68h124l8 108a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6Z" fill={m} />
      <path d="M36 98 78 68h34L33 130Z" fill={l} />
      <path d="M165 104l-50 78h49a6 6 0 0 0 6-6Z" fill="#e7a62d" />
      <path d="M33 134l58 48H36a6 6 0 0 1-6-6Z" fill="#117e86" />
      <path d="M36 98 78 68M33 130l79-62M165 104l-50 78M33 134l58 48" stroke="#f9efdb" strokeWidth="2" strokeDasharray="5 4" />
    </>
  ),
  basket: (m, d, l, w) => (
    <>
      <path d="M62 82C62 10 138 10 138 82" fill="none" stroke="#7a4a1c" strokeWidth="8" />
      <path d="M26 76h148l-16 92a14 14 0 0 1-14 12H56a14 14 0 0 1-14-12Z" fill={m} />
      <path d="M26 76h148l-16 92a14 14 0 0 1-14 12H56a14 14 0 0 1-14-12Z" fill={w} />
      <path d="M33 116h134l-5 26H38Z" fill="#09482a" />
      <path d="M40 129l10-9 10 9-10 9ZM66 129l10-9 10 9-10 9ZM92 129l10-9 10 9-10 9ZM118 129l10-9 10 9-10 9ZM144 129l8-9 8 9-8 9Z" fill={l} />
      <rect x="20" y="70" width="160" height="15" rx="7" fill={d} />
    </>
  ),
  hat: (m, d, l, w) => (
    <>
      <ellipse cx="100" cy="132" rx="90" ry="32" fill="#d99c2b" />
      <ellipse cx="100" cy="132" rx="90" ry="32" fill={w} />
      <path d="M52 128C50 40 150 40 148 128c-20 16-76 16-96 0Z" fill="#efc05c" />
      <path d="M52 128C50 40 150 40 148 128c-20 16-76 16-96 0Z" fill={w} />
      <path d="M52 108c20 14 76 14 96 0l1 20c-20 16-78 16-98 0Z" fill={m} />
      <g transform="translate(130 112) scale(.9)"><path d={LEAF} fill={l} /></g>
    </>
  ),
  scarf: (m, d, l) => (
    <>
      <path d="M60 24h80l-8 60-18 92H70l6-92Z" fill={m} />
      <path d="M60 24h80l-4 26c-24 14-50 14-72 0Z" fill={d} />
      <path d="M100 66h42l12 92h-42Z" fill={m} /><path d="M100 66h10l12 92h-10Z" fill={d} opacity=".5" />
      <path d="M108 112h40l3 22h-40ZM76 136h46l-4 20H73Z" fill="#e7a62d" />
      <path d="M114 123l6-7 6 7-6 7ZM132 123l6-7 6 7-6 7ZM80 146l6-7 6 7-6 7ZM98 146l6-7 6 7-6 7Z" fill="#09482a" />
      {[114, 122, 130, 138, 146, 152].map((x) => <path key={x} d={`M${x} 158v14`} stroke={l} strokeWidth="3" />)}
      {[74, 83, 92, 101, 110].map((x) => <path key={x} d={`M${x} 176v14`} stroke={l} strokeWidth="3" />)}
    </>
  ),
  pouch: (m, d, l) => (
    <>
      <path d="M30 66h140v84a16 16 0 0 1-16 16H46a16 16 0 0 1-16-16Z" fill={m} />
      <path d="M30 66h46v100H46a16 16 0 0 1-16-16Z" fill="#6caa32" />
      <path d="M122 116h48v34a16 16 0 0 1-16 16h-32Z" fill="#e7a62d" />
      <path d="M76 66h46v50H76Z" fill={l} />
      <path d="M76 66v100M122 66v100M76 116h94" stroke="#f9efdb" strokeWidth="2" strokeDasharray="5 4" />
      <rect x="26" y="56" width="148" height="16" rx="8" fill={d} />
      <path d="M160 64l16 22" stroke="#f9efdb" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  soap: (m, d, l) => (
    <>
      <path d="M34 92 66 62h112l-30 30Z" fill="#fff" /><path d="M148 92l30-30v60l-30 34Z" fill="#dcc89c" />
      <rect x="34" y="92" width="114" height="64" fill="#f3e3bf" />
      <path d="M66 92h50v64H66ZM66 92l32-30h50l-32 30Z" fill={m} />
      <g transform="translate(80 122) scale(.9)"><path d={LEAF} fill="#f9efdb" /><path d="M-5 28C6 14 14 4 24-3" stroke={m} strokeWidth="2.5" fill="none" /></g>
      <path d="M66 92h50" stroke={d} strokeWidth="2" />
    </>
  ),
  jar: (m, d, l) => (
    <>
      <path d="M52 62h96c14 10 16 22 16 34v66a16 16 0 0 1-16 16H52a16 16 0 0 1-16-16V96c0-12 2-24 16-34Z" fill="#dcebec" />
      <path d="M36 104h128v58a16 16 0 0 1-16 16H52a16 16 0 0 1-16-16Z" fill="#6b3a1d" />
      <g fill={m}>{[[52, 112], [76, 106], [102, 112], [128, 106], [150, 112]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="8" /><path d={`M${x} ${y}l6 20`} stroke="#4a2611" strokeWidth="5" /></g>)}</g>
      <rect x="50" y="30" width="100" height="34" rx="6" fill="#b98a4e" /><path d="M50 52h100" stroke="#96682f" strokeWidth="3" />
      <rect x="60" y="126" width="80" height="38" rx="4" fill="#f9efdb" />
      <g transform="translate(88 142) scale(.75)"><path d={LEAF} fill="#09482a" /></g>
    </>
  ),
  sandal: (m, d, l, w) => (
    <>
      {[[62, -8], [138, 8]].map(([x, r]) => (
        <g key={x} transform={`rotate(${r} ${x} 100)`}>
          <path d={`M${x} 18c26 0 34 26 30 52-3 20-6 30-4 58 2 30-8 54-26 54s-28-24-26-54c2-28-1-38-4-58-4-26 4-52 30-52Z`} fill="#7a4a1c" />
          <path d={`M${x} 25c20 0 27 22 24 45-3 20-6 30-4 58 2 26-6 47-20 47s-22-21-20-47c2-28-1-38-4-58-3-23 4-45 24-45Z`} fill={m} />
          <path d={`M${x} 25c20 0 27 22 24 45-3 20-6 30-4 58 2 26-6 47-20 47s-22-21-20-47c2-28-1-38-4-58-3-23 4-45 24-45Z`} fill={w} />
          <path d={`M${x - 27} 84C${x - 14} 74 ${x - 3} 62 ${x} 46 ${x + 3} 62 ${x + 14} 74 ${x + 27} 84`} fill="none" stroke="#09482a" strokeWidth="9" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
}
export const ART_TYPES = Object.keys(DRAW)

export default function Art({ type, tone, className }) {
  const id = 'w' + useId().replace(/\W/g, '')
  const [m, d, l] = TONES[tone] || TONES.daun
  const draw = DRAW[type] || DRAW.tote
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 4h8M8 12h8" stroke="#7a4a1c" strokeOpacity=".45" strokeWidth="2" />
          <path d="M12 0v8M4 8v8" stroke="#7a4a1c" strokeOpacity=".45" strokeWidth="2" />
        </pattern>
      </defs>
      {draw(m, d, l, `url(#${id})`)}
    </svg>
  )
}

export function Picture({ product, eager, ...rest }) {
  const tint = { laut: 'emas', emas: 'laut', daun: 'krem', cengkeh: 'daun', krem: 'daun' }[product.tone] || 'krem'
  return (
    <div className={`picture tint-${tint}`} {...rest}>
      {product.image_url
        ? <img src={product.image_url} alt={product.name} loading={eager ? 'eager' : 'lazy'} />
        : <Art type={product.art} tone={product.tone} />}
    </div>
  )
}
