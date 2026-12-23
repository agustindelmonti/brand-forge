// Shared by every script: how to copy, build, start and call the engine in each language.
import { spawn, execFile } from 'node:child_process'
import { createServer } from 'node:net'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const PATH = `${join(homedir(), '.blood/bin')}:${process.env.PATH}`

export const LANGS = {
  blood: {
    check: ['blood', 'check'],
    build: ['blood', 'build', '-o', 'engine'],
    run: ['./engine'],
    test: layer => ['blood', 'test', ...(layer ? ['-k', `${layer}:`] : [])],
    skip: ['engine'],
  },
  ts: {
    check: ['npx', 'tsc', '--noEmit'],
    build: ['npx', 'tsc', '--noEmit'],
    run: ['node', 'src/server.ts'],
    test: layer => ['node', '--test', layer ? `test/${layer}.test.ts` : 'test/**/*.test.ts'],
    skip: [],
  },
}

/** Runs a command to the end. Never throws: returns its exit code (124 on timeout) and its output. */
export function sh(cmd, cwd, { timeout = 300_000, env = {} } = {}) {
  const began = performance.now()
  return new Promise(resolve => {
    execFile(
      cmd[0],
      cmd.slice(1),
      { cwd, timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 28, env: { ...process.env, ...env, PATH } },
      (error, stdout, stderr) => {
        const code = !error ? 0 : error.killed ? 124 : typeof error.code === 'number' ? error.code : 1
        resolve({ code, out: stdout + stderr, stdout, ms: performance.now() - began })
      },
    )
  })
}

/** A throwaway copy of the engine, with its dependencies and compiler cache already warm. */
export async function workspace(lang) {
  const dir = await mkdtemp(join(tmpdir(), `forge-${lang}-`))
  await cp(join(ROOT, lang), dir, {
    recursive: true,
    verbatimSymlinks: true,
    filter: path => !LANGS[lang].skip.some(name => path === join(ROOT, lang, name)),
  })
  return dir
}
export const discard = dir => rm(dir, { recursive: true, force: true })

/** Applies `{file, find, replace}`, `{file, create}` and `{file, remove: true}` edits. Each `find` must match exactly once, so a stale edit fails. */
export async function applyEdits(dir, edits) {
  for (const { file, find, replace, create, remove } of [edits].flat()) {
    const path = join(dir, file)
    if (remove) {
      await rm(path)
      continue
    }
    if (create !== undefined) {
      await writeFile(path, create, { flag: 'wx' })
      continue
    }
    const text = await readFile(path, 'utf8')
    const count = text.split(find).length - 1
    if (count !== 1) throw new Error(`${file}: expected one match of ${JSON.stringify(find)}, found ${count}`)
    await writeFile(path, text.replace(find, () => replace))
  }
}

// Ports are handed out once per process, below the range the system uses for outgoing connections. Asking
// the system for a free one lets two engines started together get the same port and answer each other's tests.
let nextPort = 10_000 + Math.floor(Math.random() * 15_000)
async function freePort() {
  while (true) {
    const port = nextPort++
    const free = await new Promise(resolve => {
      const server = createServer().once('error', () => resolve(false))
      server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
    })
    if (free) return port
  }
}

/** Starts the engine built in `dir` and waits until it answers. */
export async function startEngine(lang, dir, env = {}) {
  const port = await freePort()
  const [bin, ...args] = LANGS[lang].run
  const began = performance.now()
  const child = spawn(bin === 'node' ? process.execPath : join(dir, bin), args, {
    cwd: dir,
    env: { ...process.env, ...env, PORT: String(port) },
    stdio: 'ignore',
  })
  let exited = false
  const gone = new Promise(resolve => child.once('exit', resolve).once('error', resolve)).then(() => (exited = true))
  const url = `http://127.0.0.1:${port}`
  const call = async (method, path, body) => {
    const res = await fetch(url + path, {
      method,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    })
    const text = await res.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { status: res.status, body: json }
  }
  const stop = async () => {
    if (!exited) child.kill('SIGKILL')
    await gone
  }
  while (true) {
    try {
      if ((await call('GET', '/health')).status === 200) break
    } catch {}
    if (exited || performance.now() - began > 15_000) {
      await stop()
      throw new Error('the engine did not start')
    }
    await new Promise(resolve => setTimeout(resolve, 2))
  }
  return { url, port, pid: child.pid, startMs: performance.now() - began, call, stop }
}

/** Runs `cases` (`{name: async ({start}) => {}}`) against the engine in `dir`. `skip` lists names to leave out. */
export async function runCases(lang, dir, cases, skip = []) {
  const results = await Promise.all(
    Object.entries(cases)
      .filter(([name]) => !skip.includes(name))
      .map(async ([name, body]) => {
        const engines = []
        const start = async env => {
          const engine = await startEngine(lang, dir, env)
          engines.push(engine)
          return engine
        }
        try {
          await body({ start })
          return { name, ok: true }
        } catch (e) {
          return { name, ok: false, why: String(e.message ?? e).slice(0, 400) }
        } finally {
          await Promise.all(engines.map(engine => engine.stop()))
        }
      }),
  )
  return results
}

/** Maps with at most `width` running at once. */
export async function pool(items, width, fn) {
  const out = Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: width }, worker))
  return out
}

/** `--name value` and `--flag` arguments. */
export function flags(defaults) {
  const out = { ...defaults }
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, '')
    if (!argv[i].startsWith('--') || !(name in defaults)) throw new Error(`unknown argument ${argv[i]}`)
    if (typeof defaults[name] === 'boolean') out[name] = true
    else {
      const value = argv[++i]
      if (value === undefined) throw new Error(`--${name} needs a value`)
      out[name] = typeof defaults[name] === 'number' ? Number(value) : value
    }
  }
  return out
}
