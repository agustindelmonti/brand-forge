import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CopySwatch } from '@/components/brand-book/copy-swatch'
import { PrintButton } from '@/components/brand-book/print-button'
import { parseColors } from '@/lib/palette'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const BUCKET = 'brand-assets'

async function load(id: string) {
  const supabase = await createClient()
  // RLS: the owner sees it always; everybody else only when brands.is_public
  const { data: brand } = await supabase.from('brands').select('*').eq('id', id).maybeSingle()
  if (!brand) return null
  const { data: images } = await supabase
    .from('images')
    .select('*')
    .eq('brand_id', id)
    .eq('is_favorite', true)
    .order('created_at', { ascending: true })
    .limit(24)
  const favorites = images ?? []
  const urls: Record<string, string> = {}
  if (favorites.length) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(
      favorites.map(i => i.storage_path),
      60 * 60 * 24 * 7,
    )
    for (const d of data ?? []) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl
  }
  return { brand, favorites: favorites.filter(i => urls[i.storage_path]), urls }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const data = await load(id)
  if (!data) return { title: 'Manual de marca | BrandForge' }
  const hero = data.favorites[0]
  const title = `${data.brand.name} · Manual de marca`
  const description = data.brand.pitch ?? 'Identidad creada con BrandForge'
  const images = hero ? [{ url: data.urls[hero.storage_path], width: 1024, height: 1024 }] : undefined
  return { title, description, openGraph: { title, description, images }, twitter: { card: 'summary_large_image', title, description, images } }
}

export default async function BrandBookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await load(id)
  if (!data) notFound()
  const { brand, favorites, urls } = data
  const palette = parseColors(brand.colors)
  const [hero, ...rest] = favorites
  const primary = palette[0]?.hex ?? '#111111'
  const chips = [brand.industry, ...(brand.personality ?? [])].filter(Boolean) as string[]

  return (
    <main className="min-h-dvh bg-[#f6f5f1] text-[#111] print:bg-white">
      <div className="mx-auto max-w-5xl px-6 py-10 md:py-16">
        <header className="flex items-center justify-between gap-4 print:hidden">
          <Link href="/" className="font-mono text-xs uppercase tracking-[0.25em] opacity-60 hover:opacity-100">
            BrandForge
          </Link>
          <PrintButton />
        </header>

        {/* Portada */}
        <section className="mt-12 grid items-end gap-10 md:grid-cols-[1.1fr_1fr]">
          <div className="space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.3em] opacity-50">Manual de marca · v1</p>
            <h1 className="text-6xl font-semibold leading-[0.95] tracking-tight md:text-8xl">{brand.name}</h1>
            {brand.pitch && <p className="max-w-md text-balance text-xl leading-snug opacity-80">{brand.pitch}</p>}
            {chips.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {chips.map(chip => (
                  <li key={chip} className="rounded-full border border-black/15 px-3 py-1 text-sm">
                    {chip}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urls[hero.storage_path]} alt={`Logo principal de ${brand.name}`} className="aspect-square w-full rounded-3xl object-cover shadow-xl" />
          ) : (
            <div className="grid aspect-square place-items-center rounded-3xl border border-dashed border-black/20 p-8 text-center opacity-60">
              Marcá opciones con ★ en el moodboard para armar el manual.
            </div>
          )}
        </section>

        {/* Logo en contextos */}
        {hero && (
          <section className="mt-20 break-inside-avoid">
            <SectionTitle n="01" title="Logo en contexto" />
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { bg: '#ffffff', label: 'Sobre claro' },
                { bg: '#0b0b0f', label: 'Sobre oscuro' },
                { bg: primary, label: 'Sobre color de marca' },
              ].map(ctx => (
                <figure key={ctx.label} className="space-y-2">
                  <div className="grid aspect-[4/3] place-items-center rounded-2xl p-8" style={{ background: ctx.bg }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urls[hero.storage_path]} alt="" className="max-h-full rounded-xl object-contain shadow-lg" style={{ maxWidth: '70%' }} />
                  </div>
                  <figcaption className="font-mono text-xs uppercase tracking-widest opacity-50">{ctx.label}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Paleta */}
        <section className="mt-20 break-inside-avoid">
          <SectionTitle n="02" title="Paleta" />
          {palette.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {palette.map((swatch, i) => (
                <div key={swatch.hex + i} className={i === 0 ? 'col-span-2 md:row-span-2' : 'min-h-[140px]'}>
                  <CopySwatch hex={swatch.hex} role={swatch.role} big={i === 0} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-lg opacity-70">{brand.colors || 'Aplicá una paleta desde el moodboard para que aparezca acá.'}</p>
          )}
        </section>

        {/* Sistema */}
        {rest.length > 0 && (
          <section className="mt-20">
            <SectionTitle n="03" title="Sistema visual" />
            <div className="columns-2 gap-4 md:columns-3">
              {rest.map(image => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={image.id} src={urls[image.storage_path]} alt="" className="mb-4 w-full break-inside-avoid rounded-2xl shadow-md" />
              ))}
            </div>
          </section>
        )}

        {/* Voz */}
        {(brand.audience || brand.style || brand.avoid) && (
          <section className="mt-20 break-inside-avoid">
            <SectionTitle n="04" title="Voz y criterio" />
            <dl className="grid gap-6 md:grid-cols-3">
              {brand.audience && <Fact label="A quién le habla" value={brand.audience} />}
              {brand.style && <Fact label="Estilo" value={brand.style} />}
              {brand.avoid && <Fact label="Qué evitar" value={brand.avoid} />}
            </dl>
          </section>
        )}

        <footer className="mt-24 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-6 text-sm opacity-60">
          <span>Generado con IA en BrandForge · Supabase + Vercel AI Gateway</span>
          <Link href="/" className="underline-offset-4 hover:underline print:hidden">
            Creá el tuyo →
          </Link>
        </footer>
      </div>
    </main>
  )
}

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <h2 className="mb-6 flex items-baseline gap-4 border-b border-black/10 pb-3">
      <span className="font-mono text-xs opacity-40">{n}</span>
      <span className="text-2xl font-semibold tracking-tight">{title}</span>
    </h2>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="font-mono text-xs uppercase tracking-widest opacity-50">{label}</dt>
      <dd className="text-lg leading-snug">{value}</dd>
    </div>
  )
}
