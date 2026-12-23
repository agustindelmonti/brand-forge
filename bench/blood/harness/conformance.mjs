// Black-box tests of SPEC.md, the same for both languages. Agents never see this file.
import assert from 'node:assert/strict'
import { placement, placementInput, random } from './reference.mjs'

export const DAY = 86_400_000
export const NOW = 1_800_000_000_000
export const gen = (userId, more = {}) => ({ userId, anonymous: false, mode: 'grid', nowMs: NOW, ...more })
export const same = (res, status, body) => assert.deepEqual({ status: res.status, body: res.body }, { status, body })

export const cases = {
  'placement: matches the rule on random boards': async ({ start }) => {
    const { call } = await start()
    const r = random(11)
    for (let i = 0; i < 60; i++) {
      const input = placementInput(r)
      const want = placement(input.anchor, input.size, input.obstacles, input.visibleArea)
      same(await call('POST', '/placement', input), 200, want)
    }
  },
  'placement: touching the gap is allowed': async ({ start }) => {
    const { call } = await start()
    const input = { anchor: { x: 1600, y: 1600 }, size: { width: 100, height: 100 }, obstacles: [{ x: -148, y: 0, width: 100, height: 100 }], visibleArea: { x: 0, y: 0, width: 100, height: 100 } }
    same(await call('POST', '/placement', input), 200, { x: 0, y: 0 })
  },
  'placement: the anchor when nothing is free': async ({ start }) => {
    const { call } = await start()
    const input = { anchor: { x: 5.5, y: 7 }, size: { width: 10, height: 10 }, obstacles: [{ x: -5000, y: -5000, width: 10000, height: 10000 }] }
    same(await call('POST', '/placement', input), 200, { x: 5.5, y: 7 })
  },
  'palette: parses hex colors, roles and ink': async ({ start }) => {
    const { call } = await start()
    same(await call('POST', '/palette/parse', { text: '#0f172a base, acento #2c5 vivo,nada,#1234567,#fffffff #abc ñandú' }), 200, {
      swatches: [
        { hex: '#0F172A', role: 'base', ink: '#FFFFFF' },
        { hex: '#2C5', role: 'acento  vivo', ink: '#0B0B0F' },
        { hex: '#ABC', role: '#fffffff  ñandú', ink: '#0B0B0F' },
      ],
    })
    same(await call('POST', '/palette/parse', { text: '' }), 200, { swatches: [] })
  },
  'palette: ink follows luminance': async ({ start }) => {
    const { call } = await start()
    const ink = async hex => (await call('POST', '/palette/parse', { text: hex })).body.swatches[0].ink
    for (const [hex, want] of [['#F00', '#FFFFFF'], ['#0F0', '#0B0B0F'], ['#00F', '#FFFFFF'], ['#FF0000', '#FFFFFF'], ['#FF9000', '#0B0B0F'], ['#0090FF', '#FFFFFF'], ['#00FF00', '#0B0B0F'], ['#8C8C8C', '#FFFFFF'], ['#8D8D8D', '#0B0B0F']]) {
      assert.equal(await ink(hex), want, hex)
    }
  },
  'palette: keeps the first eight': async ({ start }) => {
    const { call } = await start()
    const { body } = await call('POST', '/palette/parse', { text: Array(11).fill('#123456 x').join(',') })
    assert.equal(body.swatches.length, 8)
  },
  'prompt: builds each mode': async ({ start }) => {
    const { call } = await start()
    const brand = { name: 'Mate', pitch: 'tea', personality: ['cálida', 'simple'], avoid: '', audience: null }
    const ask = async (kind, mode) => (await call('POST', '/prompt', { brand, kind, direction: 'hojas', mode })).body.prompt
    const rest = 'Brand name: "Mate". What the startup does: tea. Brand personality: cálida, simple. Direction: hojas.'
    assert.equal(await ask('icon', 'grid'), `A square app icon for a startup, bold simple shape. ${rest}`)
    assert.equal(await ask('social', 'variation'), `Create a fresh variation of the reference image. A social media launch post graphic for the brand. ${rest}`)
    assert.equal(await ask('logo', 'upscale'), 'Recreate this exact image at higher resolution with crisp edges and more detail.')
  },
  'quota: per user, then global': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '2', DAILY_LIMIT_GLOBAL: '3' })
    const go = body => call('POST', '/generations', body)
    same(await go(gen('a')), 201, { id: 1, tiles: 4, remaining: 1 })
    same(await go(gen('a', { mode: 'upscale' })), 201, { id: 2, tiles: 1, remaining: 0 })
    same(await go(gen('a')), 429, { error: 'user_limit' })
    same(await go(gen('b', { anonymous: true })), 403, { error: 'anonymous' })
    same(await go(gen('b')), 201, { id: 3, tiles: 4, remaining: 1 })
    same(await go(gen('c')), 429, { error: 'global_limit' })
  },
  'quota: counts exactly 24 hours, both ends included': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '1' })
    const go = nowMs => call('POST', '/generations', gen('a', { nowMs }))
    assert.equal((await go(NOW)).status, 201)
    assert.equal((await go(NOW + DAY)).status, 429)
    assert.equal((await go(NOW + DAY + 1)).status, 201)
  },
  'quota: 40 simultaneous requests get exactly the limit': async ({ start }) => {
    const { call } = await start({ DAILY_LIMIT_PER_USER: '5' })
    const all = await Promise.all(Array.from({ length: 40 }, () => call('POST', '/generations', gen('a'))))
    assert.equal(all.filter(res => res.status === 201).length, 5)
    assert.equal(all.filter(res => res.status === 429).length, 35)
  },
  'tiles: running, then done or failed': async ({ start }) => {
    const { call } = await start()
    await call('POST', '/generations', gen('a'))
    await call('POST', '/generations', gen('a', { mode: 'upscale' }))
    const tile = (id, position, ok) => call('POST', `/generations/${id}/tiles`, { position, ok })
    same(await tile(1, 3, false), 200, { id: 1, status: 'running', ok: 0, failed: 1 })
    await tile(1, 0, true)
    same(await tile(1, 1, false), 200, { id: 1, status: 'running', ok: 1, failed: 2 })
    same(await tile(1, 2, false), 200, { id: 1, status: 'done', ok: 1, failed: 3 })
    same(await tile(2, 0, false), 200, { id: 2, status: 'failed', ok: 0, failed: 1 })
    same(await call('GET', '/generations/1'), 200, { id: 1, status: 'done', ok: 1, failed: 3 })
  },
  'tiles: refuses what does not exist and what was reported': async ({ start }) => {
    const { call } = await start()
    await call('POST', '/generations', gen('a', { mode: 'upscale' }))
    const tile = (id, position) => call('POST', `/generations/${id}/tiles`, { position, ok: true })
    same(await tile(1, 1), 400, { error: 'bad_position' })
    same(await tile(1, 0), 200, { id: 1, status: 'done', ok: 1, failed: 0 })
    same(await tile(1, 0), 409, { error: 'already_reported' })
    same(await tile(2, 0), 404, { error: 'not_found' })
    same(await tile(0, 0), 404, { error: 'not_found' })
    same(await call('GET', '/generations/2'), 404, { error: 'not_found' })
  },
  'errors: a bad body is a 400 and the engine keeps running': async ({ start }) => {
    const { call } = await start()
    for (const [path, body] of [
      ['/placement', '{bad'],
      ['/placement', { anchor: { x: 1 } }],
      ['/palette/parse', { text: 5 }],
      ['/prompt', { brand: { name: 'x' }, kind: 'nope', direction: '', mode: 'grid' }],
      ['/generations', { userId: 'a' }],
      ['/generations', '[]'],
    ]) {
      same(await call('POST', path, body), 400, { error: 'invalid_request' })
    }
    same(await call('GET', '/nope'), 404, { error: 'not_found' })
    same(await call('GET', '/health'), 200, { ok: true })
  },
}
