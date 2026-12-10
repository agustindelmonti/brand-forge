import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (data?.claims) redirect('/brands')

  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-xl space-y-6">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">BrandForge</p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Tu identidad de marca, cuatro ideas por vez.</h1>
        <p className="text-muted-foreground">
          Describí tu startup, generá una grilla de logos, íconos y assets, y quedate con lo mejor: upscale, variar, y armá tu kit de marca.
        </p>
        <Link href="/login">
          <Button size="lg" className="px-6">Empezar</Button>
        </Link>
      </div>
    </main>
  )
}
