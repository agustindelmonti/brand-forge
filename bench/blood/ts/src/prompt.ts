import type { Mode } from './ledger.ts'

export type AssetKind = 'logo' | 'icon' | 'pattern' | 'mockup' | 'social'
export type Brand = {
  name: string
  pitch?: string | null
  style?: string | null
  industry?: string | null
  audience?: string | null
  personality?: string[] | null
  colors?: string | null
  avoid?: string | null
}

const TEMPLATES: Record<AssetKind, string> = {
  logo: 'A distinctive, minimal logo mark for a startup.',
  icon: 'A square app icon for a startup, bold simple shape.',
  pattern: 'A seamless brand pattern made from simple geometric shapes.',
  mockup: 'A realistic brand mockup with studio lighting.',
  social: 'A social media launch post graphic for the brand.',
}

export function buildPrompt(brand: Brand, kind: AssetKind, direction: string, mode: Mode): string {
  if (mode === 'upscale') return 'Recreate this exact image at higher resolution with crisp edges and more detail.'
  const parts = [
    mode === 'variation' ? 'Create a fresh variation of the reference image.' : '',
    TEMPLATES[kind],
    `Brand name: "${brand.name}".`,
    brand.industry ? `Industry: ${brand.industry}.` : '',
    brand.pitch ? `What the startup does: ${brand.pitch}.` : '',
    brand.audience ? `Target audience: ${brand.audience}.` : '',
    brand.personality?.length ? `Brand personality: ${brand.personality.join(', ')}.` : '',
    brand.style ? `Visual style: ${brand.style}.` : '',
    brand.colors ? `Color direction: ${brand.colors}.` : '',
    brand.avoid ? `Avoid: ${brand.avoid}.` : '',
    `Direction: ${direction}.`,
  ]
  return parts.filter(part => part !== '').join(' ')
}
