// node harness/check-tasks.mjs [--task 05,06] [--lang all] [--jobs 3]
// Proves that every task is fair: the starting point must fail its hidden tests and the reference
// solution must pass them. Run it after touching the engine, a task or the grader.
import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { applyEdits, discard, flags, LANGS, pool, ROOT } from './lib.mjs'
import { grade, loadTasks, prepare } from './grade.mjs'

const { task: only, lang, jobs } = flags({ task: '', lang: 'all', jobs: 3 })
const tasks = await loadTasks(only)
const work = tasks.flatMap(task => (lang === 'all' ? Object.keys(LANGS) : [lang]).map(name => ({ task, name })))
await pool(work, jobs, async ({ task, name }) => {
  const dir = await prepare(task, name)
  try {
    const before = await grade(task, name, dir)
    if (task.kind === 'verification') {
      // The kit's own tests are the reference solution.
      for (const { file } of task.setup[name]) await cp(join(ROOT, name, file), join(dir, file))
    } else if (task.solution) {
      await applyEdits(dir, task.solution[name])
    } else {
      await applyEdits(dir, task.setup[name].map(({ file, find, replace }) => ({ file, find: replace, replace: find })))
    }
    const after = await grade(task, name, dir)
    const fair = !before.resolved && after.resolved
    if (!fair) process.exitCode = 1
    const detail = fair ? (after.speedup ? `${after.speedup}x` : '') : `before: ${before.why || 'passes'}\nafter: ${after.why || 'passes'}`
    console.log(`${fair ? 'ok  ' : 'BAD '} ${task.id} ${name} ${detail}`)
  } finally {
    await discard(dir)
  }
})
