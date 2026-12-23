import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { find, newLedger, report, start, statusOf, type Generation, type Mode } from './ledger.ts'
import { parsePalette } from './palette.ts'
import { findFreePosition, type Point, type Rect, type Size } from './placement.ts'
import { buildPrompt, type AssetKind, type Brand } from './prompt.ts'

const MODES = ['grid', 'variation', 'upscale']
const KINDS = ['logo', 'icon', 'pattern', 'mockup', 'social']

const ledger = newLedger({
  perUser: Number(process.env.DAILY_LIMIT_PER_USER ?? 5),
  global: Number(process.env.DAILY_LIMIT_GLOBAL ?? 60),
})

class BadRequest extends Error {}
type Fields = Record<string, unknown>

function record(value: unknown): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BadRequest()
  return value as Fields
}
function num(value: unknown): number {
  if (typeof value !== 'number') throw new BadRequest()
  return value
}
function int(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new BadRequest()
  return value as number
}
function str(value: unknown): string {
  if (typeof value !== 'string') throw new BadRequest()
  return value
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new BadRequest()
  return value
}
function oneOf<T extends string>(value: unknown, allowed: string[]): T {
  if (typeof value !== 'string' || !allowed.includes(value)) throw new BadRequest()
  return value as T
}
function optional<T>(value: unknown, parse: (value: unknown) => T): T | null {
  return value === undefined || value === null ? null : parse(value)
}
function point(value: unknown): Point {
  const o = record(value)
  return { x: num(o.x), y: num(o.y) }
}
function size(value: unknown): Size {
  const o = record(value)
  return { width: num(o.width), height: num(o.height) }
}
function rect(value: unknown): Rect {
  return { ...point(value), ...size(value) }
}
function list<T>(value: unknown, parse: (value: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new BadRequest()
  return value.map(parse)
}
function brand(value: unknown): Brand {
  const o = record(value)
  return {
    name: str(o.name),
    pitch: optional(o.pitch, str),
    style: optional(o.style, str),
    industry: optional(o.industry, str),
    audience: optional(o.audience, str),
    personality: optional(o.personality, v => list(v, str)),
    colors: optional(o.colors, str),
    avoid: optional(o.avoid, str),
  }
}

function view(generation: Generation) {
  return {
    id: generation.id,
    status: statusOf(generation),
    ok: generation.tiles.filter(tile => tile === 'ok').length,
    failed: generation.tiles.filter(tile => tile === 'failed').length,
  }
}

type Reply = { status: number; body: unknown }
const error = (status: number, code: string): Reply => ({ status, body: { error: code } })

function route(method: string, path: string, readBody: () => Fields): Reply {
  if (method === 'GET' && path === '/health') return { status: 200, body: { ok: true } }
  if (method === 'POST' && path === '/placement') {
    const o = readBody()
    const found = findFreePosition(point(o.anchor), size(o.size), list(o.obstacles, rect), optional(o.visibleArea, rect))
    return { status: 200, body: found }
  }
  if (method === 'POST' && path === '/palette/parse') {
    return { status: 200, body: { swatches: parsePalette(str(readBody().text)) } }
  }
  if (method === 'POST' && path === '/prompt') {
    const o = readBody()
    const text = buildPrompt(brand(o.brand), oneOf<AssetKind>(o.kind, KINDS), str(o.direction), oneOf<Mode>(o.mode, MODES))
    return { status: 200, body: { prompt: text } }
  }
  if (method === 'POST' && path === '/generations') {
    const o = readBody()
    const result = start(ledger, str(o.userId), bool(o.anonymous), oneOf<Mode>(o.mode, MODES), int(o.nowMs))
    if (result.kind === 'denied') return error(result.reason === 'anonymous' ? 403 : 429, result.reason)
    return { status: 201, body: { id: result.id, tiles: result.tiles, remaining: result.remaining } }
  }
  const match = /^\/generations\/(\d+)(\/tiles)?$/.exec(path)
  if (match && method === 'GET' && !match[2]) {
    const generation = find(ledger, Number(match[1]))
    return generation ? { status: 200, body: view(generation) } : error(404, 'not_found')
  }
  if (match && method === 'POST' && match[2]) {
    const o = readBody()
    const result = report(ledger, Number(match[1]), int(o.position), bool(o.ok))
    if (result.kind === 'recorded') return { status: 200, body: view(result.generation) }
    const status = { not_found: 404, bad_position: 400, already_reported: 409 }[result.reason]
    return error(status, result.reason)
  }
  return error(404, 'not_found')
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  let reply: Reply
  try {
    reply = route(req.method ?? '', req.url ?? '', () => record(JSON.parse(Buffer.concat(chunks).toString('utf8'))))
  } catch (e) {
    if (!(e instanceof BadRequest || e instanceof SyntaxError)) throw e
    reply = error(400, 'invalid_request')
  }
  const text = JSON.stringify(reply.body)
  res.writeHead(reply.status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) })
  res.end(text)
}

const port = Number(process.env.PORT ?? 8080)
createServer(handle).listen(port, '127.0.0.1', () => console.error(`listening on ${port}`))
