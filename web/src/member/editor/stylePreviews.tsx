// 風格預覽:統一範例「一隻狐狸站在小房子旁、有太陽和雲」,每種風格用自己的色票與畫法示意。viewBox 都是 0 0 320 200。
import type { ReactNode } from 'react'

const VB = '0 0 320 200'
const svgProps = { viewBox: VB, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid slice', role: 'img' as const }

// ---------- 像素風:8px 方格 ----------
export function PixelPreview() {
  const P = { bg: '#1a1c2c', wall: '#b13e53', roof: '#5d275d', sun: '#ffcd75', fox: '#ef7d57', ground: '#5d275d', white: '#ffcd75' }
  const px = (x: number, y: number, w: number, h: number, f: string, k?: string) => <rect key={k ?? `${x}-${y}-${f}`} x={x * 8} y={y * 8} width={w * 8} height={h * 8} fill={f} />
  return (
    <svg {...svgProps} shapeRendering="crispEdges" aria-label="像素風預覽">
      <rect width="320" height="200" fill={P.bg} />
      {px(33, 2, 4, 4, P.sun)}
      {px(32, 3, 1, 2, P.sun)}
      {px(37, 3, 1, 2, P.sun)}
      {px(4, 3, 6, 1, '#fff', 'c1')}
      {px(3, 4, 8, 1, '#fff', 'c2')}
      {px(2, 5, 4, 1, '#fff', 'c3')}
      {px(0, 21, 40, 4, P.ground, 'g')}
      {/* 房子 */}
      {px(4, 12, 10, 9, P.wall, 'w')}
      {px(3, 11, 12, 1, P.roof, 'r1')}
      {px(5, 10, 8, 1, P.roof, 'r2')}
      {px(7, 9, 4, 1, P.roof, 'r3')}
      {px(8, 16, 2, 5, P.sun, 'd')}
      {px(5, 14, 2, 2, P.sun, 'win')}
      {/* 狐狸 */}
      {px(22, 15, 6, 5, P.fox, 'b')}
      {px(27, 12, 4, 4, P.fox, 'h')}
      {px(27, 11, 1, 1, P.fox, 'e1')}
      {px(30, 11, 1, 1, P.fox, 'e2')}
      {px(30, 14, 2, 1, P.white, 'n')}
      {px(19, 14, 4, 2, P.fox, 't')}
      {px(18, 13, 2, 1, P.white, 'tt')}
      {px(23, 20, 1, 1, P.bg, 'l1')}
      {px(27, 20, 1, 1, P.bg, 'l2')}
      {px(29, 13, 1, 1, P.bg, 'eye')}
    </svg>
  )
}

// ---------- 幾何扁平:圓、三角、方 ----------
export function GeometricPreview() {
  return (
    <svg {...svgProps} aria-label="幾何扁平預覽">
      <rect width="320" height="200" fill="#f4f1ea" />
      <circle cx="262" cy="46" r="26" fill="#f4b942" />
      <circle cx="80" cy="44" r="14" fill="#2d7dd2" />
      <circle cx="100" cy="48" r="18" fill="#2d7dd2" />
      <rect x="66" y="48" width="48" height="14" rx="7" fill="#2d7dd2" />
      <rect x="0" y="160" width="320" height="40" fill="#1f3a5f" />
      <rect x="40" y="94" width="86" height="66" fill="#2d7dd2" />
      <polygon points="30,94 83,52 136,94" fill="#ef5b5b" />
      <rect x="72" y="116" width="22" height="44" fill="#f4f1ea" />
      <circle cx="58" cy="114" r="7" fill="#f4b942" />
      {/* 狐狸 */}
      <polygon points="150,160 160,118 196,118 206,160" fill="#ef5b5b" />
      <circle cx="226" cy="116" r="22" fill="#ef5b5b" />
      <polygon points="210,102 214,76 228,98" fill="#ef5b5b" />
      <polygon points="228,98 240,76 244,104" fill="#ef5b5b" />
      <polygon points="214,122 238,122 226,140" fill="#f4f1ea" />
      <circle cx="220" cy="112" r="3" fill="#1f3a5f" />
      <circle cx="234" cy="112" r="3" fill="#1f3a5f" />
      <polygon points="150,160 122,134 150,132" fill="#f4b942" />
    </svg>
  )
}

// ---------- 手繪塗鴉:不規則線條、塗出界 ----------
export function DoodlePreview() {
  const ink = { stroke: '#222', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  return (
    <svg {...svgProps} aria-label="手繪塗鴉預覽">
      <rect width="320" height="200" fill="#fffdf5" />
      {[40, 80, 120, 160].map((y) => (
        <path key={y} d={`M0 ${y} L320 ${y + 1}`} stroke="#d9e4f2" strokeWidth="1" />
      ))}
      {/* 色塊(故意偏移) */}
      <path d="M52 168 L50 106 L100 74 L150 106 L148 168 Z" fill="#ffd23f" transform="translate(5 4)" />
      <path d="M230 40 m-24 0 a24 24 0 1 0 48 2 a24 24 0 1 0 -48 -2" fill="#ff6f59" transform="translate(4 3)" opacity="0.85" />
      <path d="M196 168 q-4 -34 20 -44 q30 -10 50 6 q6 20 -4 38 Z" fill="#ff6f59" transform="translate(4 3)" />
      {/* 輪廓 */}
      <path d="M48 166 Q47 130 49 103 L98 71 Q123 88 147 104 Q149 135 146 167 Q100 169 48 166" {...ink} />
      <path d="M40 106 Q95 66 156 106" {...ink} />
      <path d="M86 167 Q85 140 87 124 Q103 121 112 125 Q113 145 112 167" {...ink} />
      <path d="M228 38 m-23 2 q-1 -23 21 -23 q24 1 24 22 q-1 24 -23 24 q-22 -1 -22 -23" {...ink} />
      <path d="M228 8 l0 -6 M262 40 l6 0 M196 40 l-6 0 M252 16 l5 -5 M204 16 l-5 -5" {...ink} />
      <path d="M62 44 q-14 -2 -14 12 q0 12 16 12 q34 2 44 -2 q16 -4 8 -16 q-8 -8 -18 -4 q-8 -14 -24 -2 q-8 -2 -12 0" {...ink} />
      <path d="M194 168 q-6 -36 20 -46 q30 -8 52 8 q6 22 -2 38" {...ink} />
      <path d="M262 132 q-4 -16 6 -28 q14 -6 26 4 q4 14 -6 26 q-14 4 -26 -2" {...ink} />
      <path d="M268 106 l-2 -16 l12 10 M288 108 l8 -14 l2 18" {...ink} />
      <path d="M276 124 l2 0 M290 124 l2 0 M282 132 l2 2" {...ink} strokeWidth="4" />
      <path d="M194 150 q-26 -6 -34 -28 q14 0 30 12" {...ink} />
      <path d="M158 178 q40 6 120 0" stroke="#3bceac" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  )
}

// ---------- 水彩繪本:半透明重疊 + 模糊 ----------
export function WatercolorPreview() {
  return (
    <svg {...svgProps} aria-label="水彩繪本預覽">
      <defs>
        <filter id="wc-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="wc-wob" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" />
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <rect width="320" height="200" fill="#fdf6e3" />
      <g filter="url(#wc-wob)">
        <ellipse cx="160" cy="176" rx="170" ry="26" fill="#a8d5ba" opacity="0.7" />
        <circle cx="262" cy="46" r="26" fill="#f7c59f" opacity="0.8" />
        <circle cx="252" cy="52" r="20" fill="#e5989b" opacity="0.4" />
        <ellipse cx="78" cy="46" rx="38" ry="14" fill="#8ecae6" opacity="0.6" />
        <ellipse cx="98" cy="40" rx="26" ry="12" fill="#8ecae6" opacity="0.5" />
        <rect x="42" y="100" width="88" height="66" fill="#f7c59f" opacity="0.75" />
        <polygon points="34,102 86,60 138,102" fill="#e5989b" opacity="0.7" />
        <rect x="74" y="124" width="22" height="42" fill="#8ecae6" opacity="0.6" />
        <ellipse cx="206" cy="146" rx="34" ry="22" fill="#f7c59f" opacity="0.7" />
        <ellipse cx="206" cy="146" rx="26" ry="16" fill="#e5989b" opacity="0.45" />
        <circle cx="246" cy="120" r="19" fill="#f7c59f" opacity="0.75" />
        <polygon points="232,108 236,86 248,104" fill="#e5989b" opacity="0.7" />
        <polygon points="250,104 262,86 264,110" fill="#e5989b" opacity="0.7" />
        <ellipse cx="164" cy="150" rx="22" ry="9" fill="#a8d5ba" opacity="0.6" transform="rotate(-24 164 150)" />
      </g>
      <g filter="url(#wc-blur)" stroke="#7a5c48" strokeOpacity="0.5" strokeWidth="1.2" fill="none">
        <path d="M44 166 L44 102 L86 62 L136 102 L130 166" />
        <path d="M240 114 q4 -2 8 0" />
      </g>
    </svg>
  )
}

// ---------- 剪紙拼貼:有陰影的色塊疊層 ----------
export function PapercutPreview() {
  const sh = 'drop-shadow(2px 4px 2px rgba(0,0,0,0.35))'
  const layer = (children: ReactNode, k: string) => (
    <g key={k} style={{ filter: sh }}>
      {children}
    </g>
  )
  return (
    <svg {...svgProps} aria-label="剪紙拼貼預覽">
      <rect width="320" height="200" fill="#f1faee" />
      {layer(<path d="M0 120 Q60 90 120 116 T240 110 T320 100 L320 200 L0 200 Z" fill="#2a9d8f" />, 'hill')}
      {layer(<path d="M0 150 Q80 130 160 150 T320 140 L320 200 L0 200 Z" fill="#264653" />, 'ground')}
      {layer(<circle cx="262" cy="44" r="26" fill="#f4a261" />, 'sun')}
      {layer(<path d="M52 56 q-2 -16 16 -14 q8 -12 24 -4 q18 -2 18 12 q10 2 8 12 L46 62 Q44 58 52 56 Z" fill="#fff" />, 'cloud')}
      {layer(
        <>
          <rect x="44" y="104" width="86" height="56" fill="#f4a261" />
          <polygon points="34,106 87,64 140,106" fill="#e63946" />
          <rect x="76" y="124" width="20" height="36" fill="#264653" />
        </>,
        'house',
      )}
      {layer(
        <>
          <path d="M160 168 q-6 -30 20 -40 q30 -8 46 10 l10 30 Z" fill="#e63946" />
          <path d="M214 120 q8 -22 28 -12 l4 -26 l12 24 l16 -4 q-2 18 -14 26 q-24 8 -46 -8 Z" fill="#e63946" />
          <path d="M240 132 q10 8 22 0 q-8 -2 -22 0 Z" fill="#f1faee" />
          <path d="M160 168 q-20 -4 -30 -26 q20 -6 34 14 Z" fill="#f4a261" />
        </>,
        'fox',
      )}
      <circle cx="244" cy="116" r="2.5" fill="#264653" />
    </svg>
  )
}

// ---------- 蠟筆童趣:粗描邊 + 紋理 ----------
export function CrayonPreview() {
  const edge = { stroke: '#2e282a', strokeWidth: 6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg {...svgProps} aria-label="蠟筆童趣預覽">
      <defs>
        <filter id="cr-tex" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 1.6" result="holes" />
          <feComposite in="d" in2="holes" operator="out" />
        </filter>
      </defs>
      <rect width="320" height="200" fill="#fff8e7" />
      <g filter="url(#cr-tex)">
        <rect x="-10" y="150" width="340" height="60" fill="#76b041" />
        <circle cx="260" cy="46" r="26" fill="#ffc914" {...edge} stroke="#e8a900" />
        <path d="M44 56 q-12 -2 -10 12 q2 12 18 10 q30 6 48 0 q18 -2 14 -16 q-6 -10 -18 -4 q-8 -14 -24 -4 q-14 -2 -28 2 Z" fill="#9ad8e8" {...edge} stroke="#17bebb" />
        <rect x="46" y="104" width="86" height="58" fill="#ffc914" {...edge} />
        <polygon points="34,106 90,60 144,106" fill="#e4572e" {...edge} />
        <rect x="78" y="126" width="20" height="36" fill="#17bebb" {...edge} />
        <path d="M168 164 q-8 -34 20 -44 q34 -8 50 12 l4 32 Z" fill="#e4572e" {...edge} />
        <circle cx="244" cy="116" r="22" fill="#e4572e" {...edge} />
        <polygon points="228,100 230,78 246,94" fill="#e4572e" {...edge} />
        <polygon points="248,94 262,78 262,106" fill="#e4572e" {...edge} />
        <path d="M168 164 q-30 -4 -34 -32 q28 -2 38 22 Z" fill="#ffc914" {...edge} />
      </g>
      <circle cx="238" cy="112" r="3.5" fill="#2e282a" />
      <circle cx="252" cy="112" r="3.5" fill="#2e282a" />
    </svg>
  )
}

// ---------- 等角立體:菱形面 ----------
function Cube({ x, y, w, h, top, left, right }: { x: number; y: number; w: number; h: number; top: string; left: string; right: string }) {
  // (x,y) 為頂面最上方的點;w = 邊長在畫面上的水平半寬;h = 高度
  const d = w / 2
  return (
    <g>
      <polygon points={`${x},${y} ${x + w},${y + d} ${x},${y + w} ${x - w},${y + d}`} fill={top} />
      <polygon points={`${x - w},${y + d} ${x},${y + w} ${x},${y + w + h} ${x - w},${y + d + h}`} fill={left} />
      <polygon points={`${x + w},${y + d} ${x},${y + w} ${x},${y + w + h} ${x + w},${y + d + h}`} fill={right} />
    </g>
  )
}
export function IsometricPreview() {
  return (
    <svg {...svgProps} aria-label="等角立體預覽">
      <rect width="320" height="200" fill="#edf2f4" />
      <polygon points="160,70 310,145 160,220 10,145" fill="#8d99ae" />
      <polygon points="160,84 286,147 160,210 34,147" fill="#a7b1c4" />
      <circle cx="268" cy="34" r="18" fill="#f72585" />
      <polygon points="40,40 62,30 84,40 106,34 100,48 50,50" fill="#fff" />
      {/* 房子:方塊 + 屋頂 */}
      <Cube x={92} y={92} w={36} h={34} top="#8ecae6" left="#4cc9f0" right="#2b8fb8" />
      <polygon points="56,110 92,86 128,110 92,92" fill="#f72585" opacity="0" />
      <polygon points="56,110 92,70 92,92" fill="#c21a68" />
      <polygon points="128,110 92,70 92,92" fill="#f72585" />
      <polygon points="56,110 92,92 128,110 92,128" fill="#ff5fa8" opacity="0.85" />
      {/* 狐狸:小方塊堆 */}
      <Cube x={206} y={110} w={24} h={20} top="#ffb86b" left="#f08a24" right="#c96a10" />
      <Cube x={232} y={96} w={16} h={16} top="#ffb86b" left="#f08a24" right="#c96a10" />
      <polygon points="226,88 232,76 238,90" fill="#c96a10" />
      <polygon points="244,86 252,76 252,92" fill="#f08a24" />
      <Cube x={182} y={128} w={12} h={10} top="#fff" left="#cfd8dc" right="#b0bec5" />
    </svg>
  )
}

// ---------- 黑板粉筆 ----------
export function ChalkboardPreview() {
  const c = { fill: 'none', stroke: '#f5f5f0', strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, filter: 'url(#ck-rough)' }
  return (
    <svg {...svgProps} aria-label="黑板粉筆預覽">
      <defs>
        <filter id="ck-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </defs>
      <rect width="320" height="200" fill="#1f3b2d" />
      <ellipse cx="160" cy="100" rx="180" ry="70" fill="#fff" opacity="0.05" />
      <rect x="4" y="4" width="312" height="192" fill="none" stroke="#8a6a46" strokeWidth="6" />
      <path d="M20 168 L300 168" {...c} />
      <path d="M44 168 L44 108 L90 70 L136 108 L136 168" {...c} />
      <path d="M34 112 L90 64 L146 112" {...c} />
      <path d="M76 168 L76 130 L100 130 L100 168" {...c} stroke="#f7e08a" />
      <circle cx="262" cy="46" r="20" {...c} stroke="#f7e08a" />
      <path d="M262 14 L262 8 M262 78 L262 84 M230 46 L224 46 M294 46 L300 46 M240 24 L236 20 M284 24 L288 20" {...c} stroke="#f7e08a" />
      <path d="M52 52 q-10 -2 -8 10 q2 10 16 8 h36 q14 -2 10 -14 q-6 -8 -14 -2 q-6 -10 -20 -2 q-10 -2 -20 0" {...c} stroke="#9ad1e6" />
      <path d="M170 168 q-6 -30 18 -38 q28 -6 44 10 l6 28" {...c} stroke="#f4a6b7" />
      <path d="M226 130 q-6 -20 10 -30 l-2 -22 l16 16 l14 -10 l-2 26 q-8 14 -22 22" {...c} stroke="#f4a6b7" />
      <path d="M170 168 q-30 -8 -34 -30 q20 -4 34 16" {...c} stroke="#f4a6b7" />
      <path d="M248 114 l1 0 M262 112 l1 0" {...c} strokeWidth="4" />
      <path d="M150 28 l12 0 M156 22 l0 12" {...c} stroke="#f4a6b7" />
    </svg>
  )
}

// ---------- 藍圖線稿:深藍底、白細線、尺寸標註 ----------
export function BlueprintPreview() {
  const l = { fill: 'none', stroke: '#d6e6ff', strokeWidth: 1.4, strokeLinejoin: 'round' as const }
  const dim = { fill: 'none', stroke: '#8fb8f0', strokeWidth: 1 }
  return (
    <svg {...svgProps} aria-label="藍圖線稿預覽">
      <defs>
        <pattern id="bp-s" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="#8fb8f0" strokeOpacity="0.18" strokeWidth="0.6" />
        </pattern>
        <pattern id="bp-l" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="#8fb8f0" strokeOpacity="0.35" strokeWidth="0.8" />
        </pattern>
        <marker id="bp-a" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse">
          <path d="M0 0L6 3L0 6" fill="none" stroke="#8fb8f0" strokeWidth="1" />
        </marker>
      </defs>
      <rect width="320" height="200" fill="#0b3d91" />
      <rect width="320" height="200" fill="url(#bp-s)" />
      <rect width="320" height="200" fill="url(#bp-l)" />
      <path d="M16 160 H304" {...l} />
      <path d="M40 160 V104 L88 66 L136 104 V160" {...l} />
      <path d="M32 108 L88 60 L144 108" {...l} />
      <path d="M72 160 V124 H100 V160" {...l} />
      <path d="M52 120 H64 V132 H52 Z" {...l} />
      <circle cx="262" cy="44" r="18" {...l} />
      <path d="M262 14 V74 M232 44 H292" stroke="#8fb8f0" strokeWidth="0.8" strokeDasharray="8 3 2 3" />
      <path d="M50 52 q-8 0 -8 8 q0 8 10 8 h30 q10 0 8 -9 q-4 -6 -10 -2 q-4 -8 -14 -2 q-8 -4 -16 -3" {...l} />
      <path d="M180 160 q-6 -26 14 -34 q26 -6 40 8 l6 26" {...l} />
      <path d="M232 134 q-6 -18 8 -26 l-2 -20 l14 12 l12 -8 l-2 22 q-6 12 -20 18" {...l} />
      <path d="M180 160 q-26 -6 -30 -26 q18 -2 28 14" {...l} />
      <circle cx="248" cy="108" r="1.5" fill="#d6e6ff" />
      {/* 尺寸標註 */}
      <path d="M40 176 H136" {...dim} markerStart="url(#bp-a)" markerEnd="url(#bp-a)" />
      <text x="88" y="188" fontSize="9" fill="#d6e6ff" textAnchor="middle" fontFamily="monospace">
        4,800
      </text>
      <path d="M156 160 V108" {...dim} markerStart="url(#bp-a)" markerEnd="url(#bp-a)" />
      <text x="162" y="136" fontSize="9" fill="#d6e6ff" fontFamily="monospace">
        2,600
      </text>
      <path d="M262 26 L300 8" {...dim} />
      <circle cx="304" cy="8" r="0" />
      <rect x="236" y="176" width="72" height="18" fill="none" stroke="#d6e6ff" strokeWidth="1" />
      <text x="242" y="188" fontSize="8" fill="#d6e6ff" fontFamily="monospace">
        FOX-HOUSE 01
      </text>
    </svg>
  )
}

// ---------- 復古印刷:偏移套色 + 網點 ----------
export function RisographPreview() {
  const pink = '#ff48b0'
  const blue = '#0078bf'
  const yellow = '#ffe800'
  const multiply = { mixBlendMode: 'multiply' as const }
  return (
    <svg {...svgProps} aria-label="復古印刷預覽">
      <defs>
        <pattern id="ri-dot" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
          <circle cx="3" cy="3" r="1.5" fill={blue} />
        </pattern>
        <filter id="ri-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="2" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0.5 -0.15" />
        </filter>
      </defs>
      <rect width="320" height="200" fill="#f5efe0" />
      {/* 黃色層 */}
      <g fill={yellow} style={multiply}>
        <circle cx="260" cy="46" r="28" />
        <rect x="36" y="100" width="94" height="62" />
        <path d="M176 164 q-6 -32 20 -42 q32 -8 48 12 l4 30 Z" />
      </g>
      {/* 粉色層(錯位 3px) */}
      <g fill={pink} style={multiply} transform="translate(3 -2)">
        <polygon points="30,102 84,58 140,102" />
        <path d="M176 164 q-6 -32 20 -42 q32 -8 48 12 l4 30 Z" />
        <circle cx="246" cy="116" r="20" />
        <polygon points="230,102 232,78 246,96" />
        <polygon points="248,96 262,80 262,108" />
      </g>
      {/* 藍色層:網點 + 線 */}
      <g style={multiply} transform="translate(-2 2)">
        <rect x="0" y="162" width="320" height="38" fill="url(#ri-dot)" />
        <path d="M46 56 q-12 0 -10 12 q2 10 16 8 h40 q14 -2 12 -14 q-8 -10 -16 -2 q-8 -10 -22 -2 q-10 -2 -20 -2 Z" fill={blue} opacity="0.85" />
        <rect x="70" y="122" width="22" height="40" fill={blue} />
        <circle cx="240" cy="112" r="2.6" fill={blue} />
        <circle cx="253" cy="112" r="2.6" fill={blue} />
      </g>
      <rect width="320" height="200" filter="url(#ri-grain)" opacity="0.35" />
    </svg>
  )
}

export function LowPolyPreview() {
  // 光源在左上:朝光的切面最亮、背光的最暗
  const o = ['#f6a561', '#e98a43', '#cf6f2f', '#a9531f']
  const g = ['#d9e3c0', '#a9c28f', '#7da06b', '#587a4d']
  return (
    <svg {...svgProps} aria-label="低多邊形預覽">
      <rect width="320" height="200" fill="#f7f2e7" />
      {/* 太陽:切面八角 */}
      <g>
        <polygon points="270,22 286,30 270,38" fill="#fbd98a" />
        <polygon points="270,22 254,30 270,38" fill="#fde9b6" />
        <polygon points="270,38 286,30 280,50" fill="#f0bc5c" />
        <polygon points="270,38 254,30 260,50" fill="#f6cd78" />
        <polygon points="270,38 280,50 260,50" fill="#e8ad46" />
      </g>
      {/* 雲 */}
      <polygon points="40,46 62,34 86,40 104,52 40,52" fill="#e4eaec" />
      <polygon points="62,34 86,40 70,52 40,52" fill="#f3f6f7" />
      <polygon points="86,40 104,52 70,52" fill="#cdd8dc" />
      {/* 地面 */}
      <polygon points="10,168 160,156 310,168 160,188" fill={g[1]} />
      <polygon points="10,168 160,156 160,188" fill={g[2]} />
      {/* 小房子 */}
      <polygon points="38,100 78,76 118,100" fill="#b4533f" />
      <polygon points="38,100 78,76 78,100" fill="#d4705a" />
      <polygon points="38,100 78,100 78,164 38,164" fill="#f1dcb0" />
      <polygon points="78,100 118,100 118,164 78,164" fill="#d9c08a" />
      <polygon points="56,164 56,130 70,130 70,164" fill="#8a5a3c" />
      <polygon points="70,164 70,130 84,130 84,164" fill="#6f4529" />
      {/* 狐狸:身體 */}
      <polygon points="168,128 210,114 232,138 196,160 160,150" fill={o[1]} />
      <polygon points="168,128 210,114 196,140" fill={o[0]} />
      <polygon points="210,114 232,138 196,140" fill={o[2]} />
      <polygon points="196,140 232,138 196,160" fill={o[3]} />
      <polygon points="160,150 168,128 196,140" fill={o[1]} />
      {/* 狐狸:頭與耳 */}
      <polygon points="212,92 244,98 252,118 226,128 208,114" fill={o[1]} />
      <polygon points="212,92 244,98 226,108" fill={o[0]} />
      <polygon points="226,108 244,98 252,118" fill={o[2]} />
      <polygon points="208,114 226,108 226,128" fill={o[2]} />
      <polygon points="212,92 216,72 228,95" fill={o[2]} />
      <polygon points="232,98 246,78 248,100" fill={o[3]} />
      <polygon points="240,112 252,118 244,122" fill="#2c2420" />
      <polygon points="228,104 234,106 229,109" fill="#2c2420" />
      {/* 狐狸:尾巴 */}
      <polygon points="160,150 168,128 140,122 126,142" fill={o[0]} />
      <polygon points="140,122 126,142 134,150" fill="#fbe9d4" />
      <polygon points="160,150 126,142 134,150" fill={o[2]} />
      {/* 狐狸:腿 */}
      <polygon points="176,150 190,152 188,172 176,172" fill={o[2]} />
      <polygon points="206,146 220,142 222,172 208,172" fill={o[3]} />
      {/* 投影 */}
      <polygon points="150,172 236,170 220,178 160,178" fill="#587a4d" opacity="0.35" />
    </svg>
  )
}

export const STYLE_PREVIEWS: Record<string, () => ReactNode> = {
  pixel: PixelPreview,
  geometric: GeometricPreview,
  doodle: DoodlePreview,
  watercolor: WatercolorPreview,
  papercut: PapercutPreview,
  crayon: CrayonPreview,
  isometric: IsometricPreview,
  chalkboard: ChalkboardPreview,
  blueprint: BlueprintPreview,
  risograph: RisographPreview,
  lowpoly: LowPolyPreview,
}
