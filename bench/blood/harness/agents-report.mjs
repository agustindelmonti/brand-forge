// node harness/agents-report.mjs [--out results/agents.jsonl]: summarizes recorded agent runs.
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { flags, ROOT } from './lib.mjs'

/** 95% Wilson interval of a proportion: with few runs, its width matters more than the rate. */
export function wilson(hits, n) {
  if (!n) return [0, 1]
  const z = 1.96
  const p = hits / n
  const middle = (p + (z * z) / (2 * n)) / (1 + (z * z) / n)
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n)
  return [Math.max(0, middle - half), Math.min(1, middle + half)]
}
const median = values => {
  const sorted = [...values].sort((a, b) => a - b)
  return Math.round(((sorted[(sorted.length - 1) >> 1] ?? 0) + (sorted[sorted.length >> 1] ?? 0)) / 2)
}
const sum = values => values.reduce((a, b) => a + b, 0)
const percent = value => `${Math.round(value * 100)}%`

export function summary(all) {
  // A run that opened the hidden files proves nothing.
  const runs = all.filter(run => !run.peeked)
  const lines = []
  if (runs.length < all.length) lines.push(`${all.length - runs.length} runs left out: the agent looked at the hidden files\n`)
  for (const model of new Set(runs.map(run => run.model))) {
    lines.push(`### ${model}`, '')
    lines.push('| | runs | resolved | 95% interval | $ per resolved | median s | median compiles | median output tokens |')
    lines.push('|---|---|---|---|---|---|---|---|')
    const mine = runs.filter(run => run.model === model)
    const row = (label, group) => {
      const hits = group.filter(run => run.resolved).length
      const [low, high] = wilson(hits, group.length)
      const usd = sum(group.map(run => run.usd ?? 0))
      const cells = [
        label,
        group.length,
        percent(hits / group.length),
        `${percent(low)} to ${percent(high)}`,
        hits ? (usd / hits).toFixed(2) : 'none',
        median(group.map(run => run.seconds)),
        median(group.map(run => run.compiles)),
        median(group.map(run => run.outputTokens ?? 0)),
      ]
      lines.push(`| ${cells.join(' | ')} |`)
    }
    for (const lang of new Set(mine.map(run => run.lang))) {
      const group = mine.filter(run => run.lang === lang)
      row(`**${lang}**`, group)
      for (const kind of new Set(group.map(run => run.kind))) row(`${lang}: ${kind}`, group.filter(run => run.kind === kind))
    }
    lines.push('')
  }
  return lines.join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { out } = flags({ out: 'results/agents.jsonl' })
  const text = await readFile(resolve(ROOT, out), 'utf8')
  console.log(summary(text.split('\n').filter(Boolean).map(line => JSON.parse(line))))
}
