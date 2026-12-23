import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newLedger, report, start, statusOf } from '../src/ledger.ts'
import { parsePalette } from '../src/palette.ts'
import { findFreePosition } from '../src/placement.ts'
import { buildPrompt } from '../src/prompt.ts'

const NOW = 1_000_000_000
const DAY = 86_400_000

test('unit: the user limit denies the next generation', () => {
  const l = newLedger({ perUser: 2, global: 10 })
  assert.deepEqual(start(l, 'a', false, 'grid', NOW), { kind: 'started', id: 1, tiles: 4, remaining: 1 })
  assert.deepEqual(start(l, 'a', false, 'upscale', NOW), { kind: 'started', id: 2, tiles: 1, remaining: 0 })
  assert.deepEqual(start(l, 'a', false, 'grid', NOW), { kind: 'denied', reason: 'user_limit' })
  assert.deepEqual(start(l, 'b', false, 'grid', NOW), { kind: 'started', id: 3, tiles: 4, remaining: 1 })
})

test('unit: anonymous users cannot generate', () => {
  const l = newLedger({ perUser: 2, global: 10 })
  assert.deepEqual(start(l, 'a', true, 'grid', NOW), { kind: 'denied', reason: 'anonymous' })
})

test('unit: the quota comes back after a day', () => {
  const l = newLedger({ perUser: 1, global: 10 })
  start(l, 'a', false, 'grid', NOW)
  assert.deepEqual(start(l, 'a', false, 'grid', NOW + DAY / 2), { kind: 'denied', reason: 'user_limit' })
  assert.equal(start(l, 'a', false, 'grid', NOW + DAY + 1).kind, 'started')
})

test('unit: a generation finishes when every tile is reported', () => {
  const l = newLedger({ perUser: 2, global: 10 })
  start(l, 'a', false, 'grid', NOW)
  const status = (position: number, ok: boolean) => {
    const result = report(l, 1, position, ok)
    return result.kind === 'recorded' ? statusOf(result.generation) : result.reason
  }
  assert.equal(status(0, false), 'running')
  status(1, true)
  status(2, false)
  assert.equal(status(3, false), 'done')
  assert.equal(status(3, true), 'already_reported')
})

test('unit: placement moves away from an obstacle and into view', () => {
  const taken = [{ x: 0, y: 0, width: 460, height: 510 }]
  const area = { x: -900, y: -100, width: 1000, height: 1000 }
  assert.deepEqual(findFreePosition({ x: 0, y: 0 }, { width: 460, height: 510 }, taken, area), { x: -520, y: 8 })
})

test('unit: a palette is read from free text', () => {
  assert.deepEqual(parsePalette('#0f172a base, acento #2C5,nada,#1234567'), [
    { hex: '#0F172A', role: 'base', ink: '#FFFFFF' },
    { hex: '#2C5', role: 'acento', ink: '#0B0B0F' },
  ])
})

test('unit: the prompt skips empty fields', () => {
  assert.equal(
    buildPrompt({ name: 'Mate', pitch: '', style: 'flat' }, 'logo', 'leaves', 'grid'),
    'A distinctive, minimal logo mark for a startup. Brand name: "Mate". Visual style: flat. Direction: leaves.',
  )
})
