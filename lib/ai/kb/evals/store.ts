import { readFileSync, writeFileSync } from 'node:fs'
import { addKbRun, kbEvalResultsSchema, type KbEvalResults, type KbEvalRun } from './grade'

export const KB_RESULTS_PATH = 'content/ailab/kb/evals/results.json'

export function readKbResults(path: string): KbEvalResults {
  return kbEvalResultsSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
}

export function appendKbRun(path: string, run: KbEvalRun): KbEvalResults {
  const next = addKbRun(readKbResults(path), run)
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`)
  return next
}
