// node harness/runtime.mjs [--seconds 3] [--rounds 3] [--connections 16] [--load 0.5]
// Measures both engines on this machine, alternating them: requests per second at full speed, latency at a constant
// rate, memory, CPU, cold start, size and build time. Needs `oha` (cargo install oha).
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { discard, flags, LANGS, ROOT, sh, startEngine, workspace } from './lib.mjs'
import { placementInput, random } from './reference.mjs'

const { seconds, rounds, connections, load } = flags({ seconds: 3, rounds: 3, connections: 16, load: 0.5 })
if ((await sh(['oha', '--version'], ROOT)).code) throw new Error('oha is not installed: cargo install oha')

const board = placementInput(random(42), 40)
const LOADS = {
  health: { path: '/health' },
  palette: { path: '/palette/parse', body: { text: '#0F172A base, #22C55E acento, #F8FAFC fondo, #111 texto, #E11D48 alerta' } },
  // The quota is full after a few requests, so this measures the check, always over the same 60 generations.
  quota: { path: '/generations', body: { userId: 'u', anonymous: false, mode: 'grid', nowMs: 1_800_000_000_000 }, expect: 429 },
  placement: { path: '/placement', body: board },
}

const median = values => [...values].sort((a, b) => a - b)[values.length >> 1]
const cpuMs = async pid => {
  const text = await readFile(`/proc/${pid}/stat`, 'utf8')
  const fields = text.slice(text.lastIndexOf(')') + 2).split(' ')
  return (Number(fields[11]) + Number(fields[12])) * 10
}
const memoryMb = async pid => {
  const text = await readFile(`/proc/${pid}/status`, 'utf8')
  return Number(/VmHWM:\s+(\d+)/.exec(text)[1]) / 1024
}

async function oha(url, { path, body, expect = 200 }, rate) {
  const args = ['oha', '--no-tui', '--output-format', 'json', '-z', `${seconds}s`, '-c', String(connections)]
  // With a fixed rate, latency counts from when each request should have started, so a stall is not hidden.
  if (rate) args.push('-q', String(rate), '--latency-correction')
  if (body) args.push('-m', 'POST', '-T', 'application/json', '-d', JSON.stringify(body))
  const run = await sh([...args, url + path], tmpdir())
  if (run.code) throw new Error(run.out)
  const result = JSON.parse(run.stdout)
  const wrong = Object.keys(result.statusCodeDistribution).filter(code => Number(code) !== expect)
  if (wrong.length) throw new Error(`${path}: unexpected status ${wrong}`)
  return result
}

const engines = {}
for (const lang of Object.keys(LANGS)) {
  const dir = join(ROOT, lang)
  const built = await sh(LANGS[lang].build, dir)
  if (built.code) throw new Error(built.out)
  engines[lang] = { dir, starts: [], loads: {} }
}

// Build time: from nothing, and after changing one line. TypeScript has no build, so its number is the type check.
for (const [lang, engine] of Object.entries(engines)) {
  const copy = await workspace(lang)
  try {
    const file = join(copy, lang === 'blood' ? 'palette.blood' : 'src/palette.ts')
    const edits = []
    for (let i = 9; i < 12; i++) {
      const text = await readFile(file, 'utf8')
      await writeFile(file, text.replace(/(MAX_SWATCHES(: u64)? = )\d+/, `$1${i}`))
      const run = await sh(LANGS[lang].build, copy)
      if (run.code) throw new Error(run.out)
      edits.push(run.ms)
    }
    engine.rebuildMs = median(edits)
  } finally {
    await discard(copy)
  }
  engine.sizeMb = (await stat(lang === 'blood' ? join(engine.dir, 'engine') : process.execPath)).size / 1e6
}

for (let i = 0; i < 10; i++) {
  for (const [lang, engine] of Object.entries(engines)) {
    const running = await startEngine(lang, engine.dir)
    engine.starts.push(running.startMs)
    if (i === 0) engine.idleMb = await memoryMb(running.pid)
    await running.stop()
  }
}

for (const [name, request] of Object.entries(LOADS)) {
  const env = name === 'quota' ? { DAILY_LIMIT_PER_USER: '60', DAILY_LIMIT_GLOBAL: '60' } : {}
  const full = Object.fromEntries(Object.keys(engines).map(lang => [lang, []]))
  const steady = structuredClone(full)
  const running = {}
  for (const [lang, engine] of Object.entries(engines)) running[lang] = await startEngine(lang, engine.dir, env)
  try {
    for (const lang of Object.keys(engines)) {
      if (name === 'quota') for (let i = 0; i < 60; i++) await running[lang].call('POST', request.path, request.body)
      await oha(running[lang].url, request) // warm up
    }
    for (let round = 0; round < rounds; round++) {
      // Alternate who goes first, so neither always runs on the warmer machine.
      for (const lang of round % 2 ? Object.keys(engines).reverse() : Object.keys(engines)) {
        const { pid, url } = running[lang]
        const before = await cpuMs(pid)
        const result = await oha(url, request)
        full[lang].push({ rps: result.summary.requestsPerSec, cpu: (await cpuMs(pid)) - before, n: result.summary.requestsPerSec * result.summary.total })
      }
    }
    // The same rate for both: a share of what the slower one can take.
    const rate = Math.max(1, Math.floor(load * Math.min(...Object.values(full).map(runs => median(runs.map(run => run.rps))))))
    for (let round = 0; round < rounds; round++) {
      for (const lang of round % 2 ? Object.keys(engines).reverse() : Object.keys(engines)) {
        steady[lang].push((await oha(running[lang].url, request, rate)).latencyPercentiles)
      }
    }
    for (const [lang, engine] of Object.entries(engines)) {
      engine.loads[name] = {
        rps: median(full[lang].map(run => run.rps)),
        cpuUsPerRequest: median(full[lang].map(run => (run.cpu * 1000) / run.n)),
        rate,
        ...Object.fromEntries(['p50', 'p95', 'p99'].map(p => [`${p}Ms`, median(steady[lang].map(run => run[p])) * 1000])),
        peakMb: await memoryMb(running[lang].pid),
      }
    }
  } finally {
    await Promise.all(Object.values(running).map(engine => engine.stop()))
  }
}

const version = async cmd => (await sh(cmd, ROOT)).stdout.trim().split('\n')[0]
const report = {
  at: new Date().toISOString(),
  machine: `${cpus()[0].model}, ${cpus().length} CPUs`,
  blood: await version(['blood', '--version']),
  node: process.version,
  settings: { seconds, rounds, connections, load },
  engines: Object.fromEntries(
    Object.entries(engines).map(([lang, e]) => [lang, { startMs: median(e.starts), idleMb: e.idleMb, sizeMb: e.sizeMb, rebuildMs: e.rebuildMs, loads: e.loads }]),
  ),
}
await mkdir(join(ROOT, 'results'), { recursive: true })
await writeFile(join(ROOT, 'results/runtime.json'), JSON.stringify(report, null, 2) + '\n')

const n = (value, digits = 1) => value.toFixed(value >= 100 ? 0 : digits)
console.log(`${report.machine}; ${report.blood}; Node ${report.node}\n`)
console.log('| | ' + Object.keys(engines).join(' | ') + ' |\n|---|' + '---|'.repeat(Object.keys(engines).length))
const line = (label, pick) => console.log(`| ${label} | ${Object.values(report.engines).map(pick).join(' | ')} |`)
for (const name of Object.keys(LOADS)) {
  line(`${name}: requests/s at full speed`, e => n(e.loads[name].rps))
  line(`${name}: p50 / p95 / p99 ms at ${report.engines.ts.loads[name].rate}/s`, e => ['p50Ms', 'p95Ms', 'p99Ms'].map(p => n(e.loads[name][p], 2)).join(' / '))
  line(`${name}: CPU µs per request`, e => n(e.loads[name].cpuUsPerRequest))
}
line('peak memory, MB', e => n(Math.max(...Object.values(e.loads).map(l => l.peakMb))))
line('idle memory, MB', e => n(e.idleMb))
line('cold start, ms', e => n(e.startMs))
line('binary, MB (TypeScript: the Node runtime)', e => n(e.sizeMb))
line('rebuild after a one-line change, ms (TypeScript: type check)', e => n(e.rebuildMs, 0))
