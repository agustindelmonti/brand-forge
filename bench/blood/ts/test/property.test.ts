import { test } from 'node:test'
import fc from 'fast-check'
import { newLedger, start, type Ledger } from '../src/ledger.ts'
import { inkFor, parsePalette } from '../src/palette.ts'
import { findFreePosition, type Point, type Rect, type Size } from '../src/placement.ts'

const DAY = 86_400_000
const cells = (min: number, max: number, by: number) => fc.integer({ min, max }).map(n => n * by)
const rect = fc.record({ x: cells(-60, 60, 12), y: cells(-60, 60, 12), width: cells(4, 40, 12), height: cells(4, 40, 12) })

function clearOf(p: Point, size: Size, r: Rect): boolean {
  return (
    p.x >= r.x + r.width + 48 || p.x + size.width + 48 <= r.x || p.y >= r.y + r.height + 48 || p.y + size.height + 48 <= r.y
  )
}

test('property: a placement keeps the gap and never beats a closer free anchor', () => {
  const size = { width: 240, height: 240 }
  fc.assert(
    fc.property(fc.array(rect, { maxLength: 4 }), taken => {
      const p = findFreePosition({ x: 0, y: 0 }, size, taken, null)
      const startFree = taken.every(r => clearOf({ x: 8, y: 8 }, size, r))
      return taken.every(r => clearOf(p, size, r)) && (!startFree || p.x * p.x + p.y * p.y <= 128)
    }),
    { seed: 1, numRuns: 40 },
  )
})

test('property: an empty canvas places inside the visible area when it fits', () => {
  fc.assert(
    fc.property(cells(-40, 20, 24), cells(-40, 20, 24), (x, y) => {
      const p = findFreePosition({ x: 0, y: 0 }, { width: 240, height: 240 }, [], { x, y, width: 300, height: 300 })
      return p.x >= x && p.y >= y && p.x + 240 <= x + 300 && p.y + 240 <= y + 300
    }),
    { seed: 2, numRuns: 40 },
  )
})

test('property: palettes have at most eight swatches and short hex means doubled digits', () => {
  const digit = fc.constantFrom(...'0123456789ABCDEF')
  fc.assert(
    fc.property(fc.array(fc.tuple(digit, digit, digit), { maxLength: 12 }), colors => {
      const sameInk = colors.every(c => inkFor('#' + c.join('')) === inkFor('#' + c.map(d => d + d).join('')))
      const text = colors.map(c => `#${c.join('')} role`).join(',')
      return sameInk && parsePalette(text).length === Math.min(colors.length, 8)
    }),
    { seed: 3, numRuns: 200 },
  )
})

/** Generations of `user` (everyone when null) in the 24 hours up to `now`, both ends included. */
function counted(l: Ledger, user: string | null, now: number): number {
  return l.generations.filter(g => g.createdAt + DAY >= now && (user === null || g.userId === user)).length
}

test('property: a random history never exceeds either limit', () => {
  const step = fc.record({ quarters: fc.nat({ max: 3 }), user: fc.constantFrom('a', 'b', 'c') })
  fc.assert(
    fc.property(fc.array(step, { minLength: 1, maxLength: 30 }), steps => {
      const l = newLedger({ perUser: 3, global: 5 })
      let now = 1_000_000_000
      return steps.every(({ quarters, user }) => {
        now += quarters * (DAY / 4)
        const mine = counted(l, user, now)
        const all = counted(l, null, now)
        const result = start(l, user, false, 'upscale', now)
        if (result.kind !== 'denied') return mine < 3 && all < 5 && result.remaining === 2 - mine
        return result.reason === 'user_limit' ? mine >= 3 : all >= 5 && mine < 3
      })
    }),
    { seed: 4, numRuns: 100 },
  )
})
