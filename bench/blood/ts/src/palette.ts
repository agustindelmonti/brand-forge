export type Swatch = { hex: string; role: string; ink: string }

const MAX_SWATCHES = 8

function isHexDigit(ch: string | undefined): boolean {
  return ch !== undefined && /^[0-9a-f]$/i.test(ch)
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /^[0-9a-z_]$/i.test(ch)
}

/** Finds the first #RGB or #RRGGBB in `part` that is not followed by another word character. */
function findHex(part: string): string | null {
  for (let start = 0; start < part.length; start++) {
    if (part[start] !== '#') continue
    let digits = 0
    while (digits < 6 && isHexDigit(part[start + 1 + digits])) digits++
    for (const length of [6, 3]) {
      if (digits >= length && !isWordChar(part[start + 1 + length])) return part.slice(start, start + 1 + length)
    }
  }
  return null
}

/** Black or white text, whichever reads better on the swatch. */
export function inkFor(hex: string): string {
  const digits = hex.slice(1)
  const full = digits.length === 3 ? [...digits].map(d => d + d).join('') : digits
  const channel = (at: number) => parseInt(full.slice(at, at + 2), 16) / 255
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
  return luminance > 0.55 ? '#0B0B0F' : '#FFFFFF'
}

export function parsePalette(text: string): Swatch[] {
  const swatches: Swatch[] = []
  for (const part of text.split(',')) {
    if (swatches.length === MAX_SWATCHES) break
    const hex = findHex(part)
    if (hex === null) continue
    const at = part.indexOf(hex)
    const role = (part.slice(0, at) + part.slice(at + hex.length)).trim()
    swatches.push({ hex: hex.toUpperCase(), role, ink: inkFor(hex) })
  }
  return swatches
}
