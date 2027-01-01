import type { ItemCategory } from '../domain/types'

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

/**
 * Generates original, offline-safe vector placeholder artwork for fictional pledged items.
 * Never uses copyrighted photography or real personal documents.
 */
export function generateFictionalItemArt(category: ItemCategory, code: string): string {
  const safeCode = code.replace(/[<>&"']/g, '')

  const palettes: Record<ItemCategory, { bg1: string; bg2: string; stroke: string; accent: string; icon: string }> = {
    'Gold Ornament': {
      bg1: '#1E2328',
      bg2: '#13171B',
      stroke: '#D6B469',
      accent: '#A88135',
      icon: `
        <circle cx="160" cy="96" r="44" fill="none" stroke="#D6B469" stroke-width="5"/>
        <circle cx="160" cy="96" r="34" fill="none" stroke="#A88135" stroke-width="2" stroke-dasharray="4 4"/>
        <path d="M138 60 L160 44 L182 60 L172 68 L148 68 Z" fill="#D6B469" opacity="0.85"/>
        <circle cx="160" cy="56" r="4" fill="#14A87B"/>
      `,
    },
    'Silver Article': {
      bg1: '#1F262C',
      bg2: '#14181D',
      stroke: '#CBD5E1',
      accent: '#94A3B8',
      icon: `
        <path d="M116 118 Q160 66 204 118 L194 128 Q160 88 126 128 Z" fill="none" stroke="#CBD5E1" stroke-width="4"/>
        <ellipse cx="160" cy="128" rx="34" ry="8" fill="none" stroke="#94A3B8" stroke-width="2.5"/>
        <path d="M142 84 L160 58 L178 84" fill="none" stroke="#CBD5E1" stroke-width="3"/>
      `,
    },
    Timepiece: {
      bg1: '#1C2220',
      bg2: '#121614',
      stroke: '#C49B47',
      accent: '#14A87B',
      icon: `
        <rect x="148" y="42" width="24" height="18" rx="3" fill="none" stroke="#C49B47" stroke-width="3"/>
        <rect x="148" y="132" width="24" height="18" rx="3" fill="none" stroke="#C49B47" stroke-width="3"/>
        <circle cx="160" cy="96" r="38" fill="#171C20" stroke="#C49B47" stroke-width="4"/>
        <circle cx="160" cy="96" r="30" fill="none" stroke="#14A87B" stroke-width="1.5" stroke-dasharray="2 5"/>
        <line x1="160" y1="96" x2="160" y2="74" stroke="#E4CA8D" stroke-width="3" stroke-linecap="round"/>
        <line x1="160" y1="96" x2="178" y2="104" stroke="#14A87B" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="160" cy="96" r="3" fill="#E4CA8D"/>
      `,
    },
    'Heirloom Coin': {
      bg1: '#232018',
      bg2: '#16140F',
      stroke: '#D6B469',
      accent: '#C49B47',
      icon: `
        <circle cx="146" cy="96" r="34" fill="#1E1B14" stroke="#D6B469" stroke-width="3.5"/>
        <circle cx="174" cy="96" r="34" fill="#231F16" stroke="#E4CA8D" stroke-width="3.5"/>
        <circle cx="174" cy="96" r="24" fill="none" stroke="#A88135" stroke-width="1.5" stroke-dasharray="3 3"/>
        <polygon points="174,80 179,91 190,92 182,100 184,111 174,105 164,111 166,100 158,92 169,91" fill="#D6B469" opacity="0.8"/>
      `,
    },
    'Musical Instrument': {
      bg1: '#1E1D1B',
      bg2: '#131211',
      stroke: '#C49B47',
      accent: '#35C496',
      icon: `
        <path d="M126 124 C118 100 142 84 156 98 C170 112 194 96 186 72 C180 56 196 48 204 54" fill="none" stroke="#C49B47" stroke-width="4" stroke-linecap="round"/>
        <circle cx="142" cy="112" r="20" fill="none" stroke="#D6B469" stroke-width="3"/>
        <circle cx="142" cy="112" r="6" fill="#14A87B" opacity="0.8"/>
        <line x1="156" y1="98" x2="198" y2="56" stroke="#E4CA8D" stroke-width="2"/>
      `,
    },
    'Other Lawful Item': {
      bg1: '#1D2226',
      bg2: '#14171A',
      stroke: '#35C496',
      accent: '#C49B47',
      icon: `
        <rect x="122" y="64" width="76" height="64" rx="8" fill="#171B1E" stroke="#35C496" stroke-width="3"/>
        <path d="M122 86 L198 86" stroke="#C49B47" stroke-width="2"/>
        <rect x="150" y="78" width="20" height="16" rx="3" fill="#171B1E" stroke="#C49B47" stroke-width="2"/>
      `,
    },
  }

  const p = palettes[category]
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" width="320" height="190">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.bg1}"/>
          <stop offset="100%" stop-color="${p.bg2}"/>
        </linearGradient>
      </defs>
      <rect width="320" height="190" fill="url(#bg)"/>
      <rect x="10" y="10" width="300" height="170" rx="8" fill="none" stroke="${p.stroke}" stroke-opacity="0.22" stroke-width="1"/>
      ${p.icon}
      <text x="160" y="158" text-anchor="middle" fill="${p.stroke}" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="600" letter-spacing="1.2">${category.toUpperCase()}</text>
      <text x="160" y="172" text-anchor="middle" fill="#8B95A0" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" letter-spacing="0.6">FICTIONAL DEMO · ${safeCode}</text>
    </svg>
  `
  return svgToDataUrl(svg)
}
