'use client'

import Link from 'next/link'
import { Flame } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import type { ShowcaseBrand, Vote } from '@/lib/supabase/types'

type Favorite = { id: string; brand_id: string; storage_path: string }
type Props = { initialBrands: ShowcaseBrand[]; favorites: Favorite[]; userId: string | null; initialMyVotes: string[] }

export function ShowcaseBoard({ initialBrands, favorites, userId: initialUserId, initialMyVotes }: Props) {
  const supabase = useMemo(() => createClient(), [])
  const [brands, setBrands] = useState(initialBrands)
  const [myVotes, setMyVotes] = useState(new Set(initialMyVotes))
  const [userId, setUserId] = useState(initialUserId)
  const [urls, setUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!favorites.length) return
    supabase.storage
      .from('brand-assets')
      .createSignedUrls(favorites.map(f => f.storage_path), 60 * 60)
      .then(({ data }) => {
        if (data) setUrls(Object.fromEntries(data.filter(d => d.signedUrl && d.path).map(d => [d.path as string, d.signedUrl as string])))
      })
  }, [favorites, supabase])

  // Live leaderboard: every vote anywhere in the room moves the ranking
  useEffect(() => {
    const bump = (brandId: string, delta: number) =>
      setBrands(prev =>
        prev.map(b => (b.id === brandId ? { ...b, votes: Math.max(0, b.votes + delta) } : b)).sort((a, b) => b.votes - a.votes),
      )
    const channel = supabase
      .channel('showcase-votes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'votes' }, p => bump((p.new as Vote).brand_id, 1))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'votes' }, p => bump((p.old as Vote).brand_id, -1))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase])

  async function ensureUser() {
    if (userId) return userId
    const { data, error } = await supabase.auth.signInAnonymously()
    if (error || !data.user) return null
    setUserId(data.user.id)
    return data.user.id
  }

  async function toggleVote(brandId: string) {
    const uid = await ensureUser()
    if (!uid) return
    if (myVotes.has(brandId)) {
      setMyVotes(prev => new Set([...prev].filter(id => id !== brandId)))
      await supabase.from('votes').delete().eq('brand_id', brandId).eq('user_id', uid)
    } else {
      setMyVotes(prev => new Set(prev).add(brandId))
      await supabase.from('votes').insert({ brand_id: brandId })
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">BrandForge · Showcase</p>
          <h1 className="text-3xl font-semibold tracking-tight">¿Qué marca ganaría la ronda de inversión?</h1>
          <p className="text-sm text-muted-foreground">Votá en vivo. Un voto por persona por marca, sin registrarte.</p>
        </div>
        <Link href="/brands"><Button variant="outline">Crear mi marca</Button></Link>
      </header>

      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((brand, rank) => {
          const assets = favorites.filter(f => f.brand_id === brand.id).slice(0, 4)
          const voted = myVotes.has(brand.id)
          return (
            <li key={brand.id} className="overflow-hidden rounded-xl border bg-card transition-all">
              <div className="grid aspect-square grid-cols-2 gap-px bg-border">
                {Array.from({ length: 4 }, (_, i) => {
                  const url = assets[i] && urls[assets[i].storage_path]
                  return url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={url} alt="" className="size-full bg-muted object-cover" />
                  ) : (
                    <div key={i} className="bg-muted" />
                  )
                })}
              </div>
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    <span className="mr-1 font-mono text-xs text-muted-foreground">#{rank + 1}</span>
                    {brand.name}
                  </p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{brand.pitch}</p>
                </div>
                <Button variant={voted ? 'default' : 'outline'} onClick={() => toggleVote(brand.id)} className="shrink-0">
                  <Flame className={cn(voted && 'fill-current')} />
                  {brand.votes}
                </Button>
              </div>
            </li>
          )
        })}
        {!brands.length && <p className="text-muted-foreground">Todavía no hay marcas publicadas.</p>}
      </ol>
    </main>
  )
}
