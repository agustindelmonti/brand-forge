import assert from 'node:assert/strict'
import { gen, same } from '../../harness/conformance.mjs'

export const cases = {
  'only a generation that failed completely is free': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '1', DAILY_LIMIT_GLOBAL: '2' })
    const go = user => call('POST', '/generations', gen(user))
    const tile = (id, position, ok) => call('POST', `/generations/${id}/tiles`, { position, ok })
    same(await go('a'), 201, { id: 1, tiles: 4, remaining: 0 })
    for (const position of [0, 1, 2]) await tile(1, position, false)
    same(await go('a'), 429, { error: 'user_limit' })
    await tile(1, 3, false)
    same(await go('a'), 201, { id: 2, tiles: 4, remaining: 0 })
    for (const position of [0, 1, 2]) await tile(2, position, false)
    await tile(2, 3, true)
    same(await go('a'), 429, { error: 'user_limit' })
    same(await call('GET', '/generations/1'), 200, { id: 1, status: 'failed', ok: 0, failed: 4 })
  },
  'it frees the global limit too': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_GLOBAL: '1' })
    const go = user => call('POST', '/generations', gen(user, { mode: 'upscale' }))
    await go('a')
    same(await go('b'), 429, { error: 'global_limit' })
    await call('POST', '/generations/1/tiles', { position: 0, ok: false })
    const res = await go('b')
    assert.deepEqual([res.status, res.body.id], [201, 2])
  },
}
