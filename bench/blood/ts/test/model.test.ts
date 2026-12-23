// Stateful testing: random command sequences run on a model and on the real ledger. This is the closest
// TypeScript has to `verify.spec`, but it samples histories instead of visiting every reachable state.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import fc from 'fast-check'
import { newLedger, report, start, statusOf, type Ledger } from '../src/ledger.ts'

const HALF_DAY = 43_200_000
const LIMITS = { perUser: 2, global: 3 }

type Entry = { user: string; at: number; outcome: 'running' | 'done' | 'failed' }
type World = { now: number; entries: Entry[] }
type Real = { ledger: Ledger }

const counting = (w: World, user: string | null) =>
  w.entries.filter(e => (user === null || e.user === user) && e.at + 2 >= w.now).length

function agree(w: World, r: Real) {
  assert.deepEqual(
    r.ledger.generations.map(g => ({ user: g.userId, at: g.createdAt / HALF_DAY, outcome: statusOf(g) })),
    w.entries,
  )
}

class Tick implements fc.Command<World, Real> {
  check = () => true
  run(w: World) {
    w.now++
  }
  toString = () => 'tick'
}

class Start implements fc.Command<World, Real> {
  readonly user: string
  constructor(user: string) {
    this.user = user
  }
  check = () => true
  run(w: World, r: Real) {
    const legal = counting(w, this.user) < LIMITS.perUser && counting(w, null) < LIMITS.global
    if (legal) w.entries.push({ user: this.user, at: w.now, outcome: 'running' })
    const result = start(r.ledger, this.user, false, 'upscale', w.now * HALF_DAY)
    assert.equal(result.kind === 'started', legal)
    agree(w, r)
  }
  toString = () => `start(${this.user})`
}

class Report implements fc.Command<World, Real> {
  readonly id: number
  readonly ok: boolean
  constructor(id: number, ok: boolean) {
    this.id = id
    this.ok = ok
  }
  check = (w: Readonly<World>) => this.id <= w.entries.length + 1
  run(w: World, r: Real) {
    const entry = w.entries[this.id - 1]
    const legal = entry?.outcome === 'running'
    if (entry && legal) entry.outcome = this.ok ? 'done' : 'failed'
    assert.equal(report(r.ledger, this.id, 0, this.ok).kind === 'recorded', legal)
    agree(w, r)
  }
  toString = () => `report(${this.id},${this.ok})`
}

test('model: the ledger does what the model says on random histories', () => {
  const commands = fc.commands(
    [
      fc.constant(new Tick()),
      fc.constantFrom('u0', 'u1').map(user => new Start(user)),
      fc.tuple(fc.integer({ min: 1, max: 5 }), fc.boolean()).map(([id, ok]) => new Report(id, ok)),
    ],
    { size: 'medium' },
  )
  fc.assert(
    fc.property(commands, cmds => {
      fc.modelRun(() => ({ model: { now: 0, entries: [] }, real: { ledger: newLedger(LIMITS) } }), cmds)
    }),
    { seed: 5, numRuns: 500 },
  )
})
