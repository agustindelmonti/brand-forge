// node harness/verify.mjs [--lang all] [--only id] [--jobs 2]
// Injects each bug of mutants.json and records which layer stops it: the compiler, the example tests,
// the property tests, the model, or only the hidden black-box suite.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { cases } from './conformance.mjs'
import { applyEdits, discard, flags, LANGS, pool, ROOT, runCases, sh, workspace } from './lib.mjs'

const LAYERS = ['compiler', 'unit', 'property', 'model', 'hidden']
const { lang, only, jobs } = flags({ lang: 'all', only: '', jobs: 2 })
const mutants = JSON.parse(await readFile(join(ROOT, 'mutants.json'), 'utf8')).filter(m => !only || m.id === only)
const work = (lang === 'all' ? Object.keys(LANGS) : [lang]).flatMap(name => [
  { name, mutant: null },
  ...mutants.map(mutant => ({ name, mutant })),
])

const rows = await pool(work, jobs, async ({ name, mutant }) => {
  const dir = await workspace(name)
  try {
    if (mutant) await applyEdits(dir, mutant[name])
    const stopped = {}
    const check = await sh(LANGS[name].check, dir)
    stopped.compiler = check.code !== 0
    if (!stopped.compiler) {
      for (const layer of ['unit', 'property', 'model']) stopped[layer] = (await sh(LANGS[name].test(layer), dir)).code !== 0
      const built = await sh(LANGS[name].build, dir)
      stopped.hidden = built.code !== 0 || (await runCases(name, dir, cases)).some(result => !result.ok)
    }
    return { lang: name, id: mutant?.id ?? 'original', kind: mutant?.kind ?? 'equivalent', stopped }
  } finally {
    await discard(dir)
  }
})

const mark = value => (value === undefined ? '·' : value ? 'X' : '-')
for (const name of new Set(rows.map(row => row.lang))) {
  console.log(`\n${name.padEnd(18)}${LAYERS.map(layer => layer.padEnd(10)).join('')}`)
  const mine = rows.filter(row => row.lang === name)
  for (const row of mine) console.log(row.id.padEnd(18) + LAYERS.map(layer => mark(row.stopped[layer]).padEnd(10)).join(''))
  const bugs = mine.filter(row => row.kind !== 'equivalent')
  const own = bugs.filter(row => ['compiler', 'unit', 'property', 'model'].some(layer => row.stopped[layer]))
  const alarms = mine.filter(row => row.kind === 'equivalent' && Object.values(row.stopped).some(Boolean))
  console.log(`bugs stopped before the hidden suite: ${own.length}/${bugs.length}; false alarms: ${alarms.length}/${mine.length - bugs.length}`)
}
await mkdir(join(ROOT, 'results'), { recursive: true })
await writeFile(join(ROOT, 'results/verify.json'), JSON.stringify(rows, null, 2) + '\n')
