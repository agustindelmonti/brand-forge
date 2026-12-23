import assert from 'node:assert/strict'
import { same } from '../../harness/conformance.mjs'
import { random } from '../../harness/reference.mjs'

const insets = { top: 10, right: 20, bottom: 30, left: 40 }
const limits = { min: 0.1, max: 2 }

export const cases = {
  'nothing to fit': async ({ start }) => {
    const { call } = await start()
    const box = { x: 0, y: 0, width: 10, height: 10 }
    const none = { x: 0, y: 0, scale: 1 }
    same(await call('POST', '/view/fit', { boxes: [], surface: { width: 100, height: 100 }, insets, limits }), 200, none)
    same(await call('POST', '/view/fit', { boxes: [box], surface: { width: 0, height: 100 }, insets, limits }), 200, none)
    same(await call('POST', '/view/fit', { boxes: [box], surface: { width: 100, height: -1 }, insets, limits }), 200, none)
  },
  'boxes end up centered, inside and as large as they fit': async ({ start }) => {
    const { call } = await start()
    const r = random(9)
    for (let i = 0; i < 100; i++) {
      const boxes = Array.from({ length: r.int(1, 6) }, () => ({ x: r.int(-3000, 3000), y: r.int(-3000, 3000), width: r.int(0, 900), height: r.int(0, 900) }))
      const surface = { width: r.int(30, 1600), height: r.int(30, 1000) }
      const { body } = await call('POST', '/view/fit', { boxes, surface, insets, limits })
      const [left, top] = [Math.min(...boxes.map(b => b.x)), Math.min(...boxes.map(b => b.y))]
      const [right, bottom] = [Math.max(...boxes.map(b => b.x + b.width)), Math.max(...boxes.map(b => b.y + b.height))]
      const [width, height] = [Math.max(1, surface.width - 60), Math.max(1, surface.height - 40)]
      const scale = Math.min(2, Math.max(0.1, Math.min(width / Math.max(1, right - left), height / Math.max(1, bottom - top))))
      assert.ok(Math.abs(body.scale - scale) < 1e-9, `scale ${body.scale} is not ${scale}`)
      assert.ok(Math.abs(((left + right) / 2) * body.scale + body.x - (40 + width / 2)) < 1e-6, 'centered on x')
      assert.ok(Math.abs(((top + bottom) / 2) * body.scale + body.y - (10 + height / 2)) < 1e-6, 'centered on y')
    }
  },
  'missing limits are refused': async ({ start }) => {
    const { call } = await start()
    same(await call('POST', '/view/fit', { boxes: [], surface: { width: 1, height: 1 }, insets }), 400, { error: 'invalid_request' })
  },
}
