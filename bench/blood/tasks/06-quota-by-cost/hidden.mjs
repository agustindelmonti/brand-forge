import assert from 'node:assert/strict'
import { DAY, gen, NOW, same } from '../../harness/conformance.mjs'

export const cases = {
  'units per user, reaching the limit exactly': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '6' })
    const go = more => call('POST', '/generations', gen('a', more))
    same(await go(), 201, { id: 1, tiles: 4, remaining: 2 })
    same(await go({ mode: 'variation' }), 429, { error: 'user_limit' })
    same(await go({ mode: 'upscale' }), 201, { id: 2, tiles: 1, remaining: 1 })
    same(await go({ mode: 'upscale' }), 201, { id: 3, tiles: 1, remaining: 0 })
    same(await go({ mode: 'upscale' }), 429, { error: 'user_limit' })
  },
  'units overall': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_GLOBAL: '9' })
    const go = (user, mode) => call('POST', '/generations', gen(user, { mode }))
    assert.equal((await go('a', 'grid')).status, 201)
    assert.equal((await go('b', 'grid')).status, 201)
    same(await go('c', 'grid'), 429, { error: 'global_limit' })
    same(await go('c', 'upscale'), 201, { id: 3, tiles: 1, remaining: 19 })
    same(await go('d', 'upscale'), 429, { error: 'global_limit' })
  },
  'the default limits are 20 and 240 units': async ({ start }) => {
    const { call } = await start()
    let last
    for (let user = 0; user < 12; user++) {
      for (let i = 0; i < 5; i++) last = await call('POST', '/generations', gen(`u${user}`))
      same(last, 201, { id: user * 5 + 5, tiles: 4, remaining: 0 })
    }
    same(await call('POST', '/generations', gen('u0', { mode: 'upscale' })), 429, { error: 'user_limit' })
    same(await call('POST', '/generations', gen('new', { mode: 'upscale' })), 429, { error: 'global_limit' })
  },
  'units come back after 24 hours': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '4' })
    const go = nowMs => call('POST', '/generations', gen('a', { nowMs }))
    assert.equal((await go(NOW)).status, 201)
    assert.equal((await go(NOW + DAY)).status, 429)
    assert.equal((await go(NOW + DAY + 1)).status, 201)
  },
}
