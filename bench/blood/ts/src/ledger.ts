export type Mode = 'grid' | 'variation' | 'upscale'
export type Status = 'running' | 'done' | 'failed'
export type Limits = { perUser: number; global: number }
export type Generation = {
  id: number
  userId: string
  mode: Mode
  createdAt: number
  tiles: ('pending' | 'ok' | 'failed')[]
}
export type Ledger = { limits: Limits; generations: Generation[] }

export type StartResult =
  | { kind: 'started'; id: number; tiles: number; remaining: number }
  | { kind: 'denied'; reason: 'anonymous' | 'user_limit' | 'global_limit' }
export type ReportResult =
  | { kind: 'recorded'; generation: Generation }
  | { kind: 'rejected'; reason: 'not_found' | 'bad_position' | 'already_reported' }

const DAY_MS = 24 * 60 * 60 * 1000

export function newLedger(limits: Limits): Ledger {
  return { limits, generations: [] }
}

export function tilesFor(mode: Mode): number {
  switch (mode) {
    case 'grid':
    case 'variation':
      return 4
    case 'upscale':
      return 1
  }
}

/** A generation counts toward the quota for 24 hours, both ends included. */
function countsAt(generation: Generation, now: number): boolean {
  return generation.createdAt >= now - DAY_MS
}

/** Checks the quota and records the generation in one step. */
export function start(ledger: Ledger, userId: string, anonymous: boolean, mode: Mode, now: number): StartResult {
  if (anonymous) return { kind: 'denied', reason: 'anonymous' }
  let mine = 0
  let all = 0
  for (const generation of ledger.generations) {
    if (!countsAt(generation, now)) continue
    all++
    if (generation.userId === userId) mine++
  }
  if (mine >= ledger.limits.perUser) return { kind: 'denied', reason: 'user_limit' }
  if (all >= ledger.limits.global) return { kind: 'denied', reason: 'global_limit' }
  const id = ledger.generations.length + 1
  const tiles = tilesFor(mode)
  ledger.generations.push({ id, userId, mode, createdAt: now, tiles: Array(tiles).fill('pending') })
  return { kind: 'started', id, tiles, remaining: ledger.limits.perUser - mine - 1 }
}

export function find(ledger: Ledger, id: number): Generation | null {
  return ledger.generations[id - 1] ?? null
}

/** Records the result of one tile. Each tile is reported exactly once. */
export function report(ledger: Ledger, id: number, position: number, ok: boolean): ReportResult {
  const generation = find(ledger, id)
  if (!generation) return { kind: 'rejected', reason: 'not_found' }
  const tile = generation.tiles[position]
  if (tile === undefined) return { kind: 'rejected', reason: 'bad_position' }
  if (tile !== 'pending') return { kind: 'rejected', reason: 'already_reported' }
  generation.tiles[position] = ok ? 'ok' : 'failed'
  return { kind: 'recorded', generation }
}

/** Running until every tile is reported; then done if at least one tile worked. */
export function statusOf(generation: Generation): Status {
  if (generation.tiles.includes('pending')) return 'running'
  return generation.tiles.includes('ok') ? 'done' : 'failed'
}
