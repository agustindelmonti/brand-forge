import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/server'
import { createBrand, signOut } from './actions'

export default async function BrandsPage() {
  const supabase = await createClient()
  const { data: brands } = await supabase.from('brands').select('*').order('created_at', { ascending: false })

  return (
    <main className="mx-auto max-w-4xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Tus marcas</h1>
        <form action={signOut}>
          <Button variant="ghost" size="sm" type="submit">Salir</Button>
        </form>
      </header>

      <form action={createBrand} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_2fr_2fr_auto]">
        <input name="name" required placeholder="Nombre (ej. Mate.ai)" className="h-9 rounded-md border bg-background px-3 text-sm" />
        <input name="pitch" placeholder="Qué hace la startup" className="h-9 rounded-md border bg-background px-3 text-sm" />
        <input name="style" placeholder="Estilo (ej. retro 70s, cálido, geométrico)" className="h-9 rounded-md border bg-background px-3 text-sm" />
        <Button type="submit" className="h-9">Crear marca</Button>
      </form>

      <ul className="grid gap-3 sm:grid-cols-2">
        {brands?.map(brand => (
          <li key={brand.id}>
            <Link href={`/brands/${brand.id}`} className="block rounded-xl border bg-card p-4 transition hover:border-primary">
              <p className="font-medium">{brand.name}</p>
              <p className="line-clamp-2 text-sm text-muted-foreground">{brand.pitch ?? 'Sin descripción'}</p>
              {brand.style && <p className="mt-2 font-mono text-xs uppercase tracking-wider text-primary">{brand.style}</p>}
            </Link>
          </li>
        ))}
        {!brands?.length && <p className="text-sm text-muted-foreground">Creá tu primera marca para empezar a generar.</p>}
      </ul>
    </main>
  )
}
