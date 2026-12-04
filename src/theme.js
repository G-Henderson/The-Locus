export const DEFAULT_THEME_ACCENT = '#6b36bd'
export const DEFAULT_BACKGROUND_DIM = 55

export const THEME_PRESETS = [
  { id: 'purple', name: 'Lotus Purple', accent: '#6b36bd' },
  { id: 'ocean', name: 'Ocean Blue', accent: '#1d5fa7' },
  { id: 'forest', name: 'Forest Green', accent: '#246b4c' },
  { id: 'teal', name: 'Deep Teal', accent: '#146b73' },
  { id: 'terracotta', name: 'Terracotta', accent: '#a84628' },
  { id: 'rose', name: 'Berry Rose', accent: '#9e2d62' },
  { id: 'slate', name: 'Cool Slate', accent: '#42546d' }
]

export const DEFAULT_PALETTE = {
  '--bg': '#faf7fd',
  '--bg-focus': '#f2eafb',
  '--rail-bg': '#f5eefb',
  '--ink': '#261c34',
  '--muted': '#62566e',
  '--line': '#e4daed',
  '--link': '#5e319b',
  '--accent': '#6b36bd',
  '--accent-hover': '#50258f',
  '--accent-bright': '#7840ca',
  '--accent-soft': '#f0e7fb',
  '--accent-line': '#d9c7eb',
  '--plum': '#332045',
  '--plum-soft': '#482c62',
  '--on-dark-muted': '#eadcf5',
  '--switch-border': '#a498b0',
  '--switch-bg': '#e4dce9',
  '--calendar-session': '#e3d2fa',
  '--accent-shadow': 'rgba(107, 54, 189, 0.19)',
  '--accent-shadow-hover': 'rgba(107, 54, 189, 0.22)',
  '--plum-shadow': 'rgba(51, 32, 69, 0.18)',
  '--dialog-shadow': 'rgba(51, 32, 69, 0.14)',
  '--backdrop': 'rgba(38, 20, 51, 0.35)'
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ]
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
}

function rgbToHsl([r, g, b]) {
  const nr = r / 255
  const ng = g / 255
  const nb = b / 255
  const max = Math.max(nr, ng, nb)
  const min = Math.min(nr, ng, nb)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l * 100]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === nr) h = (ng - nb) / d + (ng < nb ? 6 : 0)
  else if (max === ng) h = (nb - nr) / d + 2
  else h = (nr - ng) / d + 4
  return [h * 60, s * 100, l * 100]
}

function hslToRgb(h, s, l) {
  const ns = Math.max(0, Math.min(100, s)) / 100
  const nl = Math.max(0, Math.min(100, l)) / 100
  const c = (1 - Math.abs(2 * nl - 1)) * ns
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = nl - c / 2
  let r = 0, g = 0, b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}

function hslHex(h, s, l) {
  return rgbToHex(hslToRgb(h, s, l))
}

function channelLuminance(c) {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

export function relativeLuminance(rgb) {
  return 0.2126 * channelLuminance(rgb[0]) + 0.7152 * channelLuminance(rgb[1]) + 0.0722 * channelLuminance(rgb[2])
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexToRgb(hexA))
  const l2 = relativeLuminance(hexToRgb(hexB))
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function ensureAccessibleLightness(h, s, startL, minContrast = 4.5, targetHex = '#ffffff') {
  let l = startL
  while (l > 8 && contrastRatio(hslHex(h, s, l), targetHex) < minContrast) {
    l -= 0.5
  }
  return l
}

function rgba(rgb, alpha) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`
}

export function normalizeAccent(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())
    ? value.trim().toLowerCase()
    : DEFAULT_THEME_ACCENT
}

export function normalizeBackgroundImage(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
  } catch {}
  return ''
}

export function normalizeBackgroundDim(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return DEFAULT_BACKGROUND_DIM
  return Math.min(85, Math.max(30, Math.round(num)))
}

export function normalizeTheme(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  return {
    accent: normalizeAccent(source.accent),
    backgroundImage: normalizeBackgroundImage(source.backgroundImage),
    backgroundDim: normalizeBackgroundDim(source.backgroundDim)
  }
}

export function deriveThemePalette(hex) {
  const normalized = normalizeAccent(hex)
  if (normalized === DEFAULT_THEME_ACCENT) return { ...DEFAULT_PALETTE }

  const [h, s, l] = rgbToHsl(hexToRgb(normalized))
  const accentL = ensureAccessibleLightness(h, s, Math.min(l, 52), 4.5)
  const hoverL = accentL >= 18 ? Math.max(8, accentL - 10) : Math.min(28, accentL + 10)
  const linkL = ensureAccessibleLightness(h, Math.min(s, 72), Math.max(12, accentL - 4), 4.5, '#faf7fd')
  const brightL = Math.min(60, accentL + 6)

  const accentRgb = hslToRgb(h, s, accentL)
  const plumRgb = hslToRgb(h, Math.min(s, 38), 20)
  const backdropRgb = hslToRgb(h, Math.min(s, 42), 14)

  return {
    '--bg': hslHex(h, Math.min(s, 48), 98),
    '--bg-focus': hslHex(h, Math.min(s, 58), 94.5),
    '--rail-bg': hslHex(h, Math.min(s, 54), 95.5),
    '--ink': hslHex(h, Math.min(s, 30), 16),
    '--muted': hslHex(h, Math.min(s, 18), 38),
    '--line': hslHex(h, Math.min(s, 28), 89),
    '--link': hslHex(h, Math.min(s, 72), linkL),
    '--accent': rgbToHex(accentRgb),
    '--accent-hover': hslHex(h, s, hoverL),
    '--accent-bright': hslHex(h, Math.min(100, s + 4), brightL),
    '--accent-soft': hslHex(h, Math.min(s, 62), 94),
    '--accent-line': hslHex(h, Math.min(s, 48), 85),
    '--plum': rgbToHex(plumRgb),
    '--plum-soft': hslHex(h, Math.min(s, 36), 28),
    '--on-dark-muted': hslHex(h, Math.min(s, 45), 91),
    '--switch-border': hslHex(h, Math.min(s, 14), 64),
    '--switch-bg': hslHex(h, Math.min(s, 22), 89),
    '--calendar-session': hslHex(h, Math.min(s, 65), 89),
    '--accent-shadow': rgba(accentRgb, 0.19),
    '--accent-shadow-hover': rgba(accentRgb, 0.22),
    '--plum-shadow': rgba(plumRgb, 0.18),
    '--dialog-shadow': rgba(plumRgb, 0.14),
    '--backdrop': rgba(backdropRgb, 0.35)
  }
}

function renderScaledDataUrl(img, maxDimension, quality) {
  const ratio = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
  const width = Math.max(1, Math.round(img.naturalWidth * ratio))
  const height = Math.max(1, Math.round(img.naturalHeight * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

export async function compressBackgroundFile(file) {
  if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
    throw new Error('Choose a valid image file (PNG, JPG, WebP, or GIF).')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Could not read that image file.'))
      image.src = objectUrl
    })
    let dataUrl = renderScaledDataUrl(img, 1920, 0.82)
    if (dataUrl.length > 1_200_000) {
      dataUrl = renderScaledDataUrl(img, 1440, 0.68)
    }
    if (dataUrl.length > 1_500_000) {
      dataUrl = renderScaledDataUrl(img, 1080, 0.6)
    }
    return dataUrl
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
