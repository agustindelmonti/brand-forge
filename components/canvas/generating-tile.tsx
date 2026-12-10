'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

// Rough wall-clock budget per model (measured in prod): Recraft grid ~20s, FLUX variation/upscale ~20-25s.
const EXPECTED_MS = { grid: 16_000, variation: 24_000, upscale: 26_000 } as const
const TOTAL_STEPS = 50

let noiseUrl: string | null = null
// One small random-grain texture shared by every tile; animated by shifting it around in steps.
function getNoiseUrl() {
  if (noiseUrl || typeof document === 'undefined') return noiseUrl
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const data = ctx.createImageData(size, size)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() * 255
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  noiseUrl = canvas.toDataURL('image/png')
  return noiseUrl
}

function useNow(active: boolean, every = 120) {
  // 0 until mounted so SSR and hydration render the same markup
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [active, every])
  return now
}

/** Asymptotic fake progress: fast at first, never reaches 100% until the image actually lands. */
export function estimateProgress(startedAt: string, mode: keyof typeof EXPECTED_MS, now: number, jitter = 0) {
  if (!now) return 0
  const elapsed = Math.max(0, now - new Date(startedAt).getTime())
  const tau = EXPECTED_MS[mode] * (0.42 + jitter * 0.08)
  return Math.min(0.97, 1 - Math.exp(-elapsed / tau))
}

const HUES = [
  ['#7c3aed', '#06b6d4', '#f97316'],
  ['#2563eb', '#ec4899', '#facc15'],
  ['#10b981', '#6366f1', '#f43f5e'],
  ['#f59e0b', '#8b5cf6', '#14b8a6'],
]

type Props = {
  index: number
  startedAt: string
  mode: keyof typeof EXPECTED_MS
  size: number
}

/** Midjourney-style "diffusing" placeholder: latent color blobs + film grain that slowly resolve, with step counter. */
export function GeneratingTile({ index, startedAt, mode, size }: Props) {
  const now = useNow(true)
  const progress = estimateProgress(startedAt, mode, now, index)
  const [noise, setNoise] = useState<string | null>(null)
  useEffect(() => setNoise(getNoiseUrl()), [])

  const step = Math.max(1, Math.round(progress * TOTAL_STEPS))
  const blur = Math.round(26 - progress * 16) // latent gets a bit sharper as steps advance
  const grain = +(0.55 - progress * 0.3).toFixed(2)
  const [a, b, c] = HUES[index % HUES.length]
  const small = size < 200

  return (
    <div className="relative size-full overflow-hidden bg-neutral-900" aria-label={`Generando opción ${index + 1}`} role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
      {/* latent blobs */}
      <div
        className="bf-latent absolute -inset-1/4"
        style={{
          filter: `blur(${blur}px) saturate(1.3)`,
          background: `radial-gradient(circle at 30% 30%, ${a} 0, transparent 45%), radial-gradient(circle at 70% 60%, ${b} 0, transparent 50%), radial-gradient(circle at 40% 80%, ${c} 0, transparent 45%)`,
          opacity: +(0.35 + progress * 0.45).toFixed(2),
          animationDelay: `${index * -1.7}s`,
        }}
      />
      {/* film grain */}
      {noise && (
        <div
          className="bf-grain absolute -inset-full mix-blend-overlay"
          style={{ backgroundImage: `url(${noise})`, opacity: grain }}
        />
      )}
      {/* shimmer sweep */}
      <div className="bf-shimmer absolute inset-0" style={{ animationDelay: `${index * 0.35}s` }} />

      {/* HUD */}
      <div className="absolute inset-x-2 bottom-2 space-y-1">
        {!small && (
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-white/80 drop-shadow">
            <span>{progress < 0.08 ? 'En cola' : progress > 0.9 ? 'Refinando' : 'Difundiendo'}</span>
            <span>
              {step}/{TOTAL_STEPS}
            </span>
          </div>
        )}
        <div className="h-1 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-white/70 to-white transition-[width] duration-150 ease-linear"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
      <span className="absolute left-2 top-2 rounded bg-black/40 px-1.5 font-mono text-[10px] text-white/80 backdrop-blur">
        {index + 1}
      </span>
    </div>
  )
}

/** Image that resolves from a blurry, grainy latent to sharp the first time it arrives live. */
export function RevealImage({ src, alt, animate, placeholder }: { src: string; alt: string; animate: boolean; placeholder?: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false)
  const [noise, setNoise] = useState<string | null>(null)
  useEffect(() => {
    if (animate) setNoise(getNoiseUrl())
  }, [animate])

  return (
    <>
      {animate && !loaded && placeholder && <div className="absolute inset-0">{placeholder}</div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
        className={cn('size-full object-cover', animate && (loaded ? 'bf-reveal' : 'opacity-0'))}
      />
      {animate && loaded && (
        <>
          {noise && (
            <div
              className="bf-reveal-grain pointer-events-none absolute -inset-full mix-blend-overlay"
              style={{ backgroundImage: `url(${noise})` }}
            />
          )}
          <div className="bf-reveal-flash pointer-events-none absolute inset-0" />
        </>
      )}
    </>
  )
}
