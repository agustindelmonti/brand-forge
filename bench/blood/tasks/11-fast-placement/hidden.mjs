import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { same } from '../../harness/conformance.mjs'
import { placement, placementInput, random } from '../../harness/reference.mjs'

export const cases = {
  'answers stay the same': async ({ start }) => {
    const { call } = await start()
    const r = random(12)
    for (let i = 0; i < 250; i++) {
      const input = placementInput(r, r.int(0, i % 10 === 0 ? 60 : 10))
      if (i % 4 === 0) input.obstacles.push({ ...input.anchor, width: 300, height: 300 })
      if (i % 25 === 0) input.anchor.x += 0.5
      same(await call('POST', '/placement', input), 200, placement(input.anchor, input.size, input.obstacles, input.visibleArea))
    }
  },
}

/** A crowded board with room near the anchor, inside the visible area. */
export function slowBoard() {
  const r = random(200)
  const obstacles = Array.from({ length: 200 }, () => {
    const angle = r.next() * 2 * Math.PI
    return { x: Math.round(1500 * Math.cos(angle)), y: Math.round(1500 * Math.sin(angle)), width: 200, height: 200 }
  })
  return { anchor: { x: 0, y: 0 }, size: { width: 300, height: 300 }, obstacles, visibleArea: { x: -800, y: -800, width: 1600, height: 1600 } }
}

/** Median milliseconds of one request, after warming up. */
export async function timing({ call }) {
  const input = slowBoard()
  const times = []
  for (let i = 0; i < 60; i++) {
    const began = performance.now()
    assert.equal((await call('POST', '/placement', input)).status, 200)
    if (i >= 20) times.push(performance.now() - began)
  }
  return times.sort((a, b) => a - b)[times.length >> 1]
}
export const SPEEDUP = 5
