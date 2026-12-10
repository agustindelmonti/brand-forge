import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Database, Layers, LockKeyhole, Palette, Radio, Sparkles, Wand2, Zap } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

const MATE = [1, 2, 3, 4].map(n => `/showcase/mate-${n}.webp`)
const TANGO = [1, 2, 3, 4].map(n => `/showcase/tango-${n}.webp`)

const STEPS = [
  {
    icon: Wand2,
    title: 'Contá tu marca',
    body: 'Un brief de 4 pasos: rubro, público, personalidad y colores. Hasta lo podés dictar.',
  },
  {
    icon: Sparkles,
    title: 'Cuatro ideas por vez',
    body: 'Escribí un prompt y recibí una grilla 2×2 de logos, íconos, patrones o mockups.',
  },
  {
    icon: Layers,
    title: 'Upscale, variar, iterar',
    body: 'U1 a U4 para quedarte con una, V1 a V4 para explorar alrededor. Todo vive en un moodboard infinito.',
  },
  {
    icon: Palette,
    title: 'Paleta que respira',
    body: 'Sacá la paleta de un logo y empujala: más cálida, más fría, más contraste. Aplicala a la marca en un clic.',
  },
]

const STACK = [
  { icon: LockKeyhole, label: 'Auth', note: 'Google, GitHub y modo invitado' },
  { icon: Database, label: 'Postgres + RLS', note: 'cada marca es solo tuya' },
  { icon: Layers, label: 'Storage', note: 'assets privados, URLs firmadas' },
  { icon: Radio, label: 'Realtime', note: 'la grilla aparece sola' },
  { icon: Zap, label: 'Edge Functions', note: 'orquestan Recraft y FLUX' },
]

function Grid({ srcs, label, prompt, tilt }: { srcs: string[]; label: string; prompt: string; tilt: string }) {
  return (
    <figure
      className={`landing-float w-[min(88vw,360px)] rounded-2xl border border-white/10 bg-white/[0.04] p-3 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur ${tilt}`}
    >
      <figcaption className="mb-2 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-widest text-white/50">
        <span>
          <span className="text-sky-300">Grilla · {label}</span>
        </span>
        <span>recraft-v4.1</span>
      </figcaption>
      <p className="mb-2 truncate px-1 text-xs text-white/80">{prompt}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {srcs.map((src, i) => (
          <div key={src} className="relative overflow-hidden rounded-lg bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`${label} variación ${i + 1}`} className="aspect-square w-full object-cover" />
            <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1 font-mono text-[9px] text-white">{i + 1}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1 font-mono text-[10px] text-white/60">
        {['U1', 'U2', 'U3', 'U4'].map(t => (
          <span key={t} className="rounded border border-white/15 px-1.5 py-0.5">{t}</span>
        ))}
        <span className="w-2" />
        {['V1', 'V2', 'V3', 'V4'].map(t => (
          <span key={t} className="rounded border border-white/15 px-1.5 py-0.5">{t}</span>
        ))}
      </div>
    </figure>
  )
}

function Cta({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center gap-3 sm:flex-row ${className}`}>
      <Link
        href="/login"
        className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-neutral-950 shadow-[0_0_40px_-5px_rgba(56,189,248,0.6)] transition hover:scale-[1.03]"
      >
        Probar sin cuenta
        <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
      </Link>
      <Link
        href="/login"
        className="inline-flex h-12 items-center rounded-full border border-white/15 px-6 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
      >
        Entrar con Google o GitHub
      </Link>
    </div>
  )
}

export default async function Home() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (data?.claims) redirect('/brands')

  return (
    <main className="landing relative min-h-dvh overflow-hidden bg-[#07070b] text-white">
      {/* glow + dotted canvas */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="landing-dots absolute inset-0 opacity-40" />
        <div className="absolute -top-40 left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.25),transparent)]" />
        <div className="absolute top-[30%] -left-40 h-[500px] w-[500px] rounded-full bg-[radial-gradient(closest-side,rgba(249,115,22,0.22),transparent)]" />
        <div className="absolute top-[45%] -right-40 h-[500px] w-[500px] rounded-full bg-[radial-gradient(closest-side,rgba(34,197,94,0.2),transparent)]" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="font-mono text-xs uppercase tracking-[0.35em] text-white/80">BrandForge</span>
        <Link href="/login" className="text-sm text-white/70 transition hover:text-white">Entrar</Link>
      </header>

      {/* HERO */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pt-10 text-center sm:pt-16">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-white/70">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          Hecho en Rosario para el Supabase Hackathon 2026
        </span>
        <h1 className="mx-auto mt-6 max-w-4xl text-balance text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">
          Tu marca,{' '}
          <span className="landing-gradient bg-clip-text text-transparent">cuatro ideas</span>
          <br className="hidden sm:block" /> por vez.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-white/65">
          El estudio de branding con IA para startups. Describí tu idea, generá una grilla de logos, íconos y assets, y quedate
          con lo mejor. Como un director de arte que nunca dice que no.
        </p>

        {/* fake prompt bar */}
        <div className="mx-auto mt-10 flex max-w-2xl items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-2 pl-4 text-left shadow-2xl backdrop-blur">
          <Sparkles className="size-4 shrink-0 text-sky-300" />
          <div className="relative h-6 flex-1 overflow-hidden font-mono text-sm text-white/85">
            <div className="landing-ticker absolute inset-x-0">
              <p className="h-6 truncate leading-6">/imagine mate con un rayo, verde eléctrico</p>
              <p className="h-6 truncate leading-6">/imagine taza de café con símbolo de pago, retro 70s</p>
              <p className="h-6 truncate leading-6">/imagine monograma geométrico, trazo grueso</p>
              <p className="h-6 truncate leading-6">/imagine mate con un rayo, verde eléctrico</p>
            </div>
          </div>
          <Link
            href="/login"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white transition hover:bg-sky-400"
          >
            Generar 4
          </Link>
        </div>

        <Cta className="mt-8 justify-center" />

        {/* showcase */}
        <div className="relative mt-16 flex flex-col items-center gap-6 pb-10 lg:mt-20 lg:flex-row lg:items-start lg:justify-center lg:gap-0">
          <Grid srcs={MATE} label="Logo" prompt="Mate Labs · mate gourd with lightning bolt" tilt="lg:-rotate-6 lg:translate-y-6 lg:-mr-6 z-10" />
          <figure className="landing-float-slow z-20 w-[min(88vw,340px)] rounded-2xl border border-white/10 bg-white/[0.06] p-3 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur lg:mt-24">
            <figcaption className="mb-2 px-1 text-left font-mono text-[10px] uppercase tracking-widest text-white/50">
              Paleta · extraída del logo
            </figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/showcase/paleta.webp" alt="Paleta de colores generada para Tango Pay" className="w-full rounded-lg" />
          </figure>
          <Grid srcs={TANGO} label="Logo" prompt="Tango Pay · taza de café con símbolo de pago" tilt="lg:rotate-6 lg:translate-y-6 lg:-ml-6 z-10" />
        </div>
        <p className="relative z-10 font-mono text-[11px] text-white/40">Resultados reales generados con BrandForge, sin retoques.</p>
      </section>

      {/* HOW */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">De idea a kit de marca en minutos</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-white/20 hover:bg-white/[0.06]">
              <div className="flex items-center justify-between">
                <Icon className="size-5 text-sky-300" />
                <span className="font-mono text-xs text-white/30">0{i + 1}</span>
              </div>
              <h3 className="mt-6 font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-white/60">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* STACK */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-24">
        <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-b from-emerald-400/[0.08] to-transparent p-8 sm:p-10">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-300">Corre 100% sobre Supabase</p>
          <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
            Auth, base, archivos, tiempo real y funciones. Una sola plataforma.
          </h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {STACK.map(({ icon: Icon, label, note }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <Icon className="size-4 text-emerald-300" />
                <p className="mt-3 text-sm font-semibold">{label}</p>
                <p className="mt-1 text-xs text-white/55">{note}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-white/45">Imágenes con Recraft V4.1 y FLUX.2 pro vía Vercel AI Gateway.</p>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative z-10 mx-auto max-w-3xl px-6 pb-28 text-center">
        <h2 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">¿Cuál de las cuatro es tu marca?</h2>
        <p className="mt-4 text-white/60">Sin tarjeta, sin registro. Entrás como invitado y generás tu primera grilla en segundos.</p>
        <Cta className="mt-8 justify-center" />
      </section>

      <footer className="relative z-10 border-t border-white/10 py-6 text-center font-mono text-[11px] text-white/40">
        BrandForge · Supabase Hackathon Rosario 2026
      </footer>
    </main>
  )
}
