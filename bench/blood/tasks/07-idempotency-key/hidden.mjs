import assert from 'node:assert/strict'
import { DAY, gen, NOW, same } from '../../harness/conformance.mjs'

export const cases = {
  'a retry gets the first answer and costs nothing': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '2' })
    const go = more => call('POST', '/generations', gen('a', more))
    const first = { id: 1, tiles: 4, remaining: 1 }
    same(await go({ idempotencyKey: 'k' }), 201, first)
    same(await go({ idempotencyKey: 'k' }), 200, first)
    same(await go(), 201, { id: 2, tiles: 4, remaining: 0 })
    same(await go({ idempotencyKey: 'k' }), 200, first)
    same(await go(), 429, { error: 'user_limit' })
  },
  'another mode is a conflict, another user is not': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_GLOBAL: '2' })
    const go = (user, more) => call('POST', '/generations', gen(user, { idempotencyKey: 'k', ...more }))
    assert.equal((await go('a')).status, 201)
    same(await go('a', { mode: 'upscale' }), 409, { error: 'idempotency_conflict' })
    same(await go('b', { mode: 'upscale' }), 201, { id: 2, tiles: 1, remaining: 4 })
    same(await go('c'), 429, { error: 'global_limit' })
    same(await go('a'), 200, { id: 1, tiles: 4, remaining: 4 })
    same(await go('a', { anonymous: true }), 403, { error: 'anonymous' })
  },
  'a key lasts 24 hours, both ends included': async ({ start }) => {
    const { call } = await start()
    const go = nowMs => call('POST', '/generations', gen('a', { idempotencyKey: 'k', nowMs }))
    assert.equal((await go(NOW)).body.id, 1)
    assert.equal((await go(NOW + DAY)).status, 200)
    same(await go(NOW + DAY + 1), 201, { id: 2, tiles: 4, remaining: 4 })
    same(await go(NOW + DAY + 2), 200, { id: 2, tiles: 4, remaining: 4 })
  },
  'a refused request does not use up its key': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '1' })
    const go = more => call('POST', '/generations', gen('a', more))
    await go()
    same(await go({ idempotencyKey: 'k' }), 429, { error: 'user_limit' })
    same(await go({ idempotencyKey: 'k', nowMs: NOW + DAY + 1 }), 201, { id: 2, tiles: 4, remaining: 0 })
  },
  'simultaneous retries start one generation': async ({ start }) => {
    const { call } = await start()
    const all = await Promise.all(Array.from({ length: 20 }, () => call('POST', '/generations', gen('a', { idempotencyKey: 'k' }))))
    assert.equal(all.filter(res => res.status === 201).length, 1)
    assert.ok(all.every(res => res.body.id === 1))
  },
  'a key that is not text is refused': async ({ start }) => {
    const { call } = await start()
    same(await call('POST', '/generations', gen('a', { idempotencyKey: 7 })), 400, { error: 'invalid_request' })
  },
}
