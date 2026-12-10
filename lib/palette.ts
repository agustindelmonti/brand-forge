export type ParsedSwatch = { hex: string; role: string }

/** brands.colors is free text ("#0F172A base, #22C55E acento" when applied from a palette card). */
export function parseColors(text: string | null | undefined): ParsedSwatch[] {
  if (!text) return []
  const out: ParsedSwatch[] = []
  for (const part of text.split(',')) {
    const match = part.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i)
    if (!match) continue
    out.push({ hex: match[0].toUpperCase(), role: part.replace(match[0], '').trim() })
  }
  return out.slice(0, 8)
}

/** Black or white text, whichever reads better on the swatch. */
export function inkFor(hex: string) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255)
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.55 ? '#0b0b0f' : '#ffffff'
}
