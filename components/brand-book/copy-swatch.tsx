'use client'

import { useState } from 'react'
import { inkFor } from '@/lib/palette'

export function CopySwatch({ hex, role, big }: { hex: string; role: string; big?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(hex)
        setCopied(true)
        setTimeout(() => setCopied(false), 1200)
      }}
      className="group flex size-full flex-col justify-end rounded-2xl p-4 text-left transition hover:scale-[1.02]"
      style={{ background: hex, color: inkFor(hex), minHeight: big ? 220 : 140 }}
      title="Copiar HEX"
    >
      <span className="text-xs uppercase tracking-widest opacity-70">{role || 'Color'}</span>
      <span className="font-mono text-lg font-semibold">{copied ? '¡Copiado!' : hex}</span>
    </button>
  )
}
