// Prepares a task's workspace and grades what is left in it.
import { cp, readdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { cases as conformance } from './conformance.mjs'
import { applyEdits, discard, LANGS, pool, ROOT, runCases, sh, startEngine, workspace } from './lib.mjs'

export async function loadTasks(only = '') {
  const names = (await readdir(join(ROOT, 'tasks'))).sort().filter(name => !only || only.split(',').some(id => name.startsWith(id)))
  return Promise.all(
    names.map(async id => {
      const dir = join(ROOT, 'tasks', id)
      const hidden = join(dir, 'hidden.mjs')
      return {
        id,
        ...JSON.parse(await readFile(join(dir, 'task.json'), 'utf8')),
        prompt: await readFile(join(dir, 'prompt.md'), 'utf8'),
        hidden: existsSync(hidden) ? await import(hidden) : { cases: {} },
      }
    }),
  )
}

export async function prepare(task, lang) {
  const dir = await workspace(lang)
  if (task.setup) await applyEdits(dir, task.setup[lang])
  await cp(join(ROOT, 'SPEC.md'), join(dir, 'SPEC.md'))
  return dir
}

const isTest = (path, patterns) =>
  patterns.some(p => (p.startsWith('*') ? path.endsWith(p.slice(1)) : p.endsWith('/') ? path.startsWith(p) : path === p))

/** Source files (not tests, not caches) by path. */
async function sources(dir, patterns) {
  const out = {}
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name).slice(dir.length + 1)
    if (!entry.isFile() || /^(\.blood|node_modules)\//.test(path) || !/\.(blood|ts)$/.test(path) || isTest(path, patterns)) continue
    out[path] = await readFile(join(dir, path), 'utf8')
  }
  return out
}

async function gradeTests(task, lang, dir) {
  const patterns = task.tests[lang]
  const clean = join(ROOT, lang)
  if (JSON.stringify(Object.entries(await sources(dir, patterns)).sort()) !== JSON.stringify(Object.entries(await sources(clean, patterns)).sort())) {
    return { resolved: false, why: 'changed files that are not tests' }
  }
  const own = await sh(LANGS[lang].test(), dir)
  if (own.code) return { resolved: false, why: 'its tests fail on the correct code' }
  const all = JSON.parse(await readFile(join(ROOT, 'mutants.json'), 'utf8'))
  const mutants = all.filter(m => task.mutants.includes(m.id))
  const results = await pool(mutants, 3, async mutant => {
    const copy = `${dir}-${mutant.id}`
    await cp(dir, copy, { recursive: true, verbatimSymlinks: true })
    try {
      await applyEdits(copy, mutant[lang])
      return { mutant, failed: (await sh(LANGS[lang].test(), copy)).code !== 0 }
    } finally {
      await discard(copy)
    }
  })
  const missed = results.filter(r => r.mutant.kind !== 'equivalent' && !r.failed).map(r => r.mutant.id)
  const alarms = results.filter(r => r.mutant.kind === 'equivalent' && r.failed).map(r => r.mutant.id)
  const bugs = results.filter(r => r.mutant.kind !== 'equivalent').length
  return {
    resolved: !missed.length && !alarms.length,
    caught: bugs - missed.length,
    bugs,
    why: [missed.length && `missed ${missed.join(', ')}`, alarms.length && `false alarm on ${alarms.join(', ')}`].filter(Boolean).join('; '),
  }
}

/** `{resolved, why, ...}` for the engine in `dir`. */
export async function grade(task, lang, dir) {
  if (task.kind === 'verification') return gradeTests(task, lang, dir)
  const built = await sh(LANGS[lang].build, dir)
  if (built.code) return { resolved: false, why: 'does not build' }
  const hidden = await runCases(lang, dir, task.hidden.cases)
  const regressions = await runCases(lang, dir, conformance, task.overrides)
  const failed = [...hidden, ...regressions].filter(result => !result.ok)
  const out = {
    hidden: `${hidden.filter(r => r.ok).length}/${hidden.length}`,
    regressions: regressions.filter(r => !r.ok).length,
  }
  if (task.timing && !failed.length) {
    const time = async where => {
      const engine = await startEngine(lang, where)
      try {
        return await task.hidden.timing(engine)
      } finally {
        await engine.stop()
      }
    }
    const base = join(ROOT, lang)
    await sh(LANGS[lang].build, base)
    out.speedup = Number(((await time(base)) / (await time(dir))).toFixed(1))
    if (out.speedup < task.hidden.SPEEDUP) return { resolved: false, ...out, why: `only ${out.speedup} times faster` }
  }
  return { resolved: !failed.length, ...out, why: failed.map(r => `${r.name}: ${r.why}`).join('\n') }
}
