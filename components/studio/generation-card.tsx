'use client'

import { Download, Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { BrandImage, Generation } from '@/lib/supabase/types'

const MODE_LABEL = { grid: 'Grilla', variation: 'Variación', upscale: 'Upscale' } as const

type Props = {
  generation: Generation
  images: BrandImage[]
  urls: Record<string, string>
  onUpscale: (image: BrandImage) => void
  onVary: (image: BrandImage) => void
  onFavorite: (image: BrandImage) => void
}

export function GenerationCard({ generation, images, urls, onUpscale, onVary, onFavorite }: Props) {
  const slots = generation.mode === 'upscale' ? 1 : 4
  const byPosition = new Map(images.map(i => [i.position, i]))

  return (
    <article className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm">
          <span className="mr-2 font-mono text-xs uppercase tracking-wider text-primary">
            {MODE_LABEL[generation.mode]} · {generation.asset_kind}
          </span>
          {generation.prompt}
        </p>
        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{generation.model}</span>
      </div>

      <div className={cn('grid gap-2 overflow-hidden rounded-xl', slots === 4 ? 'grid-cols-2' : 'grid-cols-1')}>
        {Array.from({ length: slots }, (_, position) => {
          const image = byPosition.get(position)
          const url = image && urls[image.storage_path]
          return (
            <div key={position} className="group relative aspect-square bg-muted">
              {url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={`Opción ${position + 1}`} className="size-full object-cover" />
              ) : generation.status === 'failed' ? (
                <div className="grid size-full place-items-center text-xs text-destructive">Falló</div>
              ) : (
                <div className="size-full animate-pulse bg-gradient-to-br from-muted to-secondary" />
              )}
              {image && url && (
                <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <Button size="icon-sm" variant="secondary" onClick={() => onFavorite(image)} aria-label="Agregar al kit">
                    <Star className={cn(image.is_favorite && 'fill-current text-yellow-500')} />
                  </Button>
                  <a href={url} download target="_blank" rel="noreferrer">
                    <Button size="icon-sm" variant="secondary" aria-label="Descargar">
                      <Download />
                    </Button>
                  </a>
                </div>
              )}
              {image?.is_favorite && <Star className="absolute left-2 top-2 size-4 fill-yellow-400 text-yellow-500" />}
            </div>
          )
        })}
      </div>

      {generation.mode !== 'upscale' && (
        <div className="flex flex-wrap gap-1.5">
          {[0, 1, 2, 3].map(p => (
            <Button key={`u${p}`} size="sm" variant="outline" disabled={!byPosition.get(p)} onClick={() => onUpscale(byPosition.get(p)!)}>
              U{p + 1}
            </Button>
          ))}
          <span className="w-2" />
          {[0, 1, 2, 3].map(p => (
            <Button key={`v${p}`} size="sm" variant="outline" disabled={!byPosition.get(p)} onClick={() => onVary(byPosition.get(p)!)}>
              V{p + 1}
            </Button>
          ))}
        </div>
      )}
      {generation.error && generation.status !== 'done' && (
        <p className="text-xs text-destructive">{generation.error}</p>
      )}
    </article>
  )
}
