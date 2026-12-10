'use client'

import { useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { AssetKind } from '@/lib/supabase/types'

const KINDS: { value: AssetKind; label: string }[] = [
  { value: 'logo', label: 'Logo' },
  { value: 'icon', label: 'Ícono de app' },
  { value: 'pattern', label: 'Patrón' },
  { value: 'mockup', label: 'Mockup' },
  { value: 'social', label: 'Post social' },
]

export function PromptBar({ onGenerate }: { onGenerate: (prompt: string, kind: AssetKind) => Promise<void> }) {
  const [text, setText] = useState('')
  const [kind, setKind] = useState<AssetKind>('logo')
  const [pending, setPending] = useState(false)

  async function submit() {
    const prompt = text.trim()
    if (!prompt || pending) return
    setPending(true)
    setText('')
    await onGenerate(prompt, kind)
    setPending(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }

  return (
    <section className="fixed bottom-4 left-1/2 w-[min(720px,calc(100%-2rem))] -translate-x-1/2 space-y-2 rounded-xl border bg-card p-3 shadow-lg">
      <div className="flex flex-wrap gap-1">
        {KINDS.map(k => (
          <Button key={k.value} size="xs" variant={kind === k.value ? 'default' : 'ghost'} onClick={() => setKind(k.value)}>
            {k.label}
          </Button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          maxLength={1000}
          placeholder="/imagine un mate futurista con circuitos, tonos verde y crema"
          className="min-h-12 flex-1 resize-none rounded-md border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button onClick={submit} disabled={!text.trim() || pending} className="h-12 px-5">
          Generar 4
        </Button>
      </div>
    </section>
  )
}
