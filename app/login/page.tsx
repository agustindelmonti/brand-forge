'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    const { error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${location.origin}/auth/callback` },
          })
    setPending(false)
    if (error) return setError(error.message)
    router.push('/brands')
    router.refresh()
  }

  async function guest() {
    setPending(true)
    const { error } = await supabase.auth.signInAnonymously()
    setPending(false)
    if (error) return setError(error.message)
    router.push('/brands')
    router.refresh()
  }

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">{mode === 'signin' ? 'Entrar a BrandForge' : 'Crear cuenta'}</h1>
          <p className="text-sm text-muted-foreground">Tu marca, en cuatro variaciones por vez.</p>
        </div>
        <input
          type="email"
          required
          placeholder="founder@startup.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="h-9 w-full rounded-md border bg-background px-3 text-sm"
        />
        <input
          type="password"
          required
          minLength={6}
          placeholder="Contraseña"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="h-9 w-full rounded-md border bg-background px-3 text-sm"
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {mode === 'signin' ? 'Entrar' : 'Registrarme'}
        </Button>
        <Button type="button" variant="outline" className="w-full" onClick={guest} disabled={pending}>
          Probar sin cuenta
        </Button>
        <button
          type="button"
          className="w-full text-center text-xs text-muted-foreground underline"
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        >
          {mode === 'signin' ? '¿No tenés cuenta? Registrate' : 'Ya tengo cuenta'}
        </button>
      </form>
    </main>
  )
}
