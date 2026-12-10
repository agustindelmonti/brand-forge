'use client'

import { Printer } from 'lucide-react'

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-full border border-current/20 px-4 py-2 text-sm hover:bg-black/5 print:hidden"
    >
      <Printer className="size-4" /> Descargar PDF
    </button>
  )
}
