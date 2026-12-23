import assert from 'node:assert/strict'
import { same } from '../../harness/conformance.mjs'
import { random } from '../../harness/reference.mjs'

const near = (got, want) => {
  assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort())
  for (const key of Object.keys(want)) assert.ok(Math.abs(got[key] - want[key]) < 1e-6, `${key}: ${got[key]} is not ${want[key]}`)
}
function arrow(from, to) {
  const center = b => [b.x + b.width / 2, b.y + b.height / 2]
  const leave = (box, [tx, ty]) => {
    const [cx, cy] = center(box)
    const [dx, dy] = [tx - cx, ty - cy]
    if (!dx && !dy) return [cx, cy]
    const k = Math.min(dx ? box.width / 2 / Math.abs(dx) : Infinity, dy ? box.height / 2 / Math.abs(dy) : Infinity)
    return [cx + dx * k, cy + dy * k]
  }
  const [ax, ay] = leave(from, center(to))
  const [bx, by] = leave(to, center(from))
  const length = Math.hypot(bx - ax, by - ay) || 1
  const [ux, uy] = [((bx - ax) / length) * 6, ((by - ay) / length) * 6]
  return { x1: ax + ux, y1: ay + uy, x2: bx - ux, y2: by - uy }
}

export const cases = {
  'worked examples': async ({ start }) => {
    const { call } = await start()
    const box = (x, y, width = 100, height = 100) => ({ x, y, width, height })
    const ask = async (from, to) => (await call('POST', '/arrow', { from, to })).body
    near(await ask(box(0, 0), box(300, 0)), { x1: 106, y1: 50, x2: 294, y2: 50 })
    near(await ask(box(0, 0), box(0, 300)), { x1: 50, y1: 106, x2: 50, y2: 294 })
    near(await ask(box(0, 0), box(-50, -50, 200, 200)), { x1: 50, y1: 50, x2: 50, y2: 50 })
    near(await ask(box(0, 0), box(100, 0)), { x1: 100, y1: 50, x2: 100, y2: 50 })
  },
  'random boxes, overlapping ones too': async ({ start }) => {
    const { call } = await start()
    const r = random(8)
    const box = () => ({ x: r.int(-300, 300), y: r.int(-300, 300), width: r.int(1, 400), height: r.int(1, 400) })
    for (let i = 0; i < 100; i++) {
      const [from, to] = [box(), box()]
      near((await call('POST', '/arrow', { from, to })).body, arrow(from, to))
    }
  },
  'a missing box is refused': async ({ start }) => {
    const { call } = await start()
    same(await call('POST', '/arrow', { from: { x: 0, y: 0, width: 1, height: 1 } }), 400, { error: 'invalid_request' })
  },
}
