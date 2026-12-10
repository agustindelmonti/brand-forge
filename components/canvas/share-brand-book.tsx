'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BookOpen, Check, Copy, ExternalLink, Globe, Lock } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

type Props = { brandId: string; initialPublic: boolean; favoritesCount: number }

/** "Manual de marca": publish the ★ kit as a public page and show a QR so the room can open it on their phones. */
export function ShareBrandBook({ brandId, initialPublic, favoritesCount }: Props) {
  const [open, setOpen] = useState(false)
  const [isPublic, setIsPublic] = useState(initialPublic)
  const [busy, setBusy] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [url, setUrl] = useState('')

  useEffect(() => setUrl(`${window.location.origin}/m/${brandId}`), [brandId])
  useEffect(() => {
    if (!open || !url) return
    QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: '#0b0b0f', light: '#ffffff' } }).then(setQr)
  }, [open, url])

  async function togglePublic() {
    setBusy(true)
    const next = !isPublic
    const { error } = await createClient().from('brands').update({ is_public: next }).eq('id', brandId)
    if (!error) setIsPublic(next)
    setBusy(false)
  }

  return (
    <div className="relative">
      <Button size="sm" variant={open ? 'default' : 'outline'} onClick={() => setOpen(o => !o)}>
        <BookOpen /> Manual
      </Button>
      {open && (
        <aside
          aria-label="Manual de marca"
          className="absolute right-0 top-10 z-20 w-80 space-y-3 rounded-lg border border-border bg-card/95 p-4 shadow-lg backdrop-blur"
        >
          <div>
            <h2 className="font-medium">Manual de marca</h2>
            <p className="text-xs text-muted-foreground">
              Una página con tu logo en contexto, la paleta aplicada y los {favoritesCount} assets del kit ★.
            </p>
          </div>

          <button
            type="button"
            onClick={togglePublic}
            disabled={busy}
            className={cn(
              'flex w-full items-center justify-between rounded-md border px-3 py-2 text-sm transition',
              isPublic ? 'border-primary bg-primary/5' : 'hover:border-primary',
            )}
          >
            <span className="flex items-center gap-2">
              {isPublic ? <Globe className="size-4 text-primary" /> : <Lock className="size-4" />}
              {isPublic ? 'Público: cualquiera con el link' : 'Privado: solo vos'}
            </span>
            <span className={cn('h-5 w-9 rounded-full p-0.5 transition', isPublic ? 'bg-primary' : 'bg-muted')}>
              <span className={cn('block size-4 rounded-full bg-white shadow transition', isPublic && 'translate-x-4')} />
            </span>
          </button>

          {isPublic && qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR del manual de marca" className="mx-auto w-48 rounded-md border bg-white p-2" />
          )}

          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => {
                navigator.clipboard?.writeText(url)
                setCopied(true)
                setTimeout(() => setCopied(false), 1200)
              }}
            >
              {copied ? <Check /> : <Copy />} {copied ? 'Copiado' : 'Copiar link'}
            </Button>
            <a href={`/m/${brandId}`} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: 'sm' }), 'flex-1')}>
              <ExternalLink /> Abrir
            </a>
          </div>
        </aside>
      )}
    </div>
  )
}
