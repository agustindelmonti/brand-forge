// node harness/conform.mjs [--lang blood|ts|all]: both engines against SPEC.md.
import { join } from 'node:path'
import { cases } from './conformance.mjs'
import { flags, LANGS, ROOT, runCases, sh } from './lib.mjs'

const { lang } = flags({ lang: 'all' })
for (const name of lang === 'all' ? Object.keys(LANGS) : [lang]) {
  const dir = join(ROOT, name)
  const built = await sh(LANGS[name].build, dir)
  if (built.code) {
    console.log(`${name}: does not build\n${built.out}`)
    process.exitCode = 1
    continue
  }
  const results = await runCases(name, dir, cases)
  const failed = results.filter(result => !result.ok)
  console.log(`${name}: ${results.length - failed.length}/${results.length}`)
  for (const { name: test, why } of failed) console.log(`  FAIL ${test}\n       ${why}`)
  if (failed.length) process.exitCode = 1
}
