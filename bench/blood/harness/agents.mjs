// node harness/agents.mjs [--runs 5] [--lang all] [--task 05,06] [--model claude-sonnet-5-6] [--jobs 2]
//                         [--budget 3] [--minutes 20] [--out results/agents.jsonl]
// Gives each task to Claude Code in a throwaway copy of the engine and grades what it leaves with the hidden tests.
// Every finished run is one line of --out. Running it again continues where it stopped. THIS SPENDS TOKENS.
import { spawn } from 'node:child_process'
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { discard, flags, LANGS, PATH, pool, ROOT } from './lib.mjs'
import { grade, loadTasks, prepare } from './grade.mjs'
import { summary } from './agents-report.mjs'

const options = flags({
  runs: 5,
  lang: 'all',
  task: '',
  model: 'claude-sonnet-5-6',
  jobs: 2,
  budget: 3,
  minutes: 20,
  out: 'results/agents.jsonl',
})
const out = resolve(ROOT, options.out)

// Both languages get the same kind of help: where the documentation is, and the commands that judge the work.
const HELP = {
  blood: `The engine is written in Blood 0.0.19, a new language you have probably not seen. Read \`blood guide\` first; the full
guide is in ~/.blood/default/share/skill (start with SKILL.md). Build with \`blood build -o engine\`, test with \`blood test\`.`,
  ts: `The engine is written in TypeScript and runs on Node 22 without a build step. The type definitions of its dependencies are in
node_modules. Check with \`npx tsc --noEmit\`, test with \`npm test\`.`,
}
const promptFor = (task, lang) => `${HELP[lang]}

The current folder is an HTTP engine; SPEC.md is its contract.

${task.prompt}
Work only inside this folder. Finish when it builds and its tests pass. Nobody will answer questions, so decide yourself.`

const COMPILES = {
  blood: /\bblood\s+(--\S+\s+)*(check|build|test|run|lint)\b/,
  ts: /\btsc\b|\bnpm (run )?(test|t|check)\b|node --test/,
}

/** Runs Claude Code to the end and counts what it did from its event stream. */
function agent(dir, lang, prompt) {
  return new Promise(done => {
    const tools = 'Bash,Read,Edit,Write,Glob,Grep'
    const args = ['-p', prompt, '--model', options.model, '--output-format', 'stream-json', '--verbose', '--safe-mode']
    args.push('--no-session-persistence', '--max-budget-usd', String(options.budget))
    args.push('--permission-mode', 'acceptEdits', '--tools', tools, '--allowedTools', tools)
    const began = performance.now()
    const child = spawn('claude', args, { cwd: dir, env: { ...process.env, PATH }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
    const run = { ended: 'crashed', tools: 0, compiles: 0, peeked: false }
    let buffer = ''
    let errors = ''
    const timer = setTimeout(() => {
      run.ended = 'timeout'
      process.kill(-child.pid, 'SIGKILL')
    }, options.minutes * 60_000)
    const read = line => {
      let event
      try {
        event = JSON.parse(line)
      } catch {
        return
      }
      for (const part of event.type === 'assistant' ? event.message.content : []) {
        if (part.type !== 'tool_use') continue
        run.tools++
        const input = JSON.stringify(part.input)
        if (part.name === 'Bash' && COMPILES[lang].test(part.input.command ?? '')) run.compiles++
        if (input.includes(ROOT.replace(/\/$/, '')) || input.includes('bench/blood')) run.peeked = true
      }
      if (event.type === 'result') {
        const usage = event.usage ?? {}
        run.ended = event.subtype
        run.usd = event.total_cost_usd
        run.turns = event.num_turns
        run.outputTokens = usage.output_tokens
        run.inputTokens = (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0)
        if (event.is_error) run.error = String(event.result ?? '').slice(0, 300)
      }
    }
    child.stdout.on('data', chunk => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop()
      lines.forEach(read)
    })
    child.stderr.on('data', chunk => (errors += chunk))
    child.once('error', e => (errors += e.message))
    child.once('close', () => {
      clearTimeout(timer)
      read(buffer)
      if (run.ended === 'crashed') run.error = errors.slice(0, 300)
      done({ ...run, seconds: Math.round((performance.now() - began) / 1000) })
    })
  })
}

const readRuns = async () =>
  (await readFile(out, 'utf8').catch(() => ''))
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line))

const key = run => [run.model, run.task, run.lang, run.run].join('/')
await mkdir(dirname(out), { recursive: true })
const recorded = new Set((await readRuns()).map(key))
const tasks = await loadTasks(options.task)
const langs = options.lang === 'all' ? Object.keys(LANGS) : [options.lang]
// Round by round, both languages side by side, so an interrupted benchmark is still a fair one.
const work = Array.from({ length: options.runs }, (_, i) => tasks.flatMap(task => langs.map(lang => ({ task, lang, run: i + 1 }))))
  .flat()
  .filter(item => !recorded.has(key({ model: options.model, task: item.task.id, lang: item.lang, run: item.run })))
console.log(`${work.length} runs to go, ${recorded.size} already recorded; at most $${work.length * options.budget}`)

let broken = 0
await pool(work, options.jobs, async ({ task, lang, run }) => {
  if (broken >= 3) return
  const dir = await prepare(task, lang)
  try {
    const did = await agent(dir, lang, promptFor(task, lang))
    // A run that never reached the model says nothing about the language: don't record it, and stop after three.
    if (!did.outputTokens && did.ended !== 'timeout') {
      broken++
      console.log(`${task.id} ${lang} #${run}: the agent did not run: ${did.error}`)
      process.exitCode = 1
      return
    }
    const graded = await grade(task, lang, dir)
    const record = { model: options.model, task: task.id, kind: task.kind, lang, run, ...graded, ...did, at: new Date().toISOString() }
    await appendFile(out, JSON.stringify(record) + '\n')
    const verdict = graded.resolved ? 'resolved' : 'NOT resolved'
    console.log(`${task.id} ${lang} #${run}: ${verdict} $${did.usd?.toFixed(2)} ${did.seconds}s ${did.compiles} compiles ${did.peeked ? 'PEEKED' : ''}`)
  } finally {
    await discard(dir)
  }
})
console.log('\n' + summary(await readRuns()))
