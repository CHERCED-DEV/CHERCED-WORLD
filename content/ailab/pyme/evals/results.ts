import { z } from 'zod'
import { PYME_EVAL_KINDS } from './battery'

export const PYME_HISTORY_MAX = 20

const kindTotals = z.object({ cases: z.number().int().min(0), passed: z.number().int().min(0) })

export const pymeEvalRunSchema = z.object({
  id: z.string().min(1),
  at: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'fecha inválida'),
  battery: z.string().min(1),
  provider: z.string().min(1),
  model: z.string().min(1),
  simulated: z.boolean(),
  cases: z.number().int().min(0),
  passed: z.number().int().min(0),
  blockingFailed: z.number().int().min(0),
  byKind: z.record(z.enum(PYME_EVAL_KINDS), kindTotals),
  failures: z.array(z.object({ caseId: z.string(), kind: z.enum(PYME_EVAL_KINDS), blocking: z.boolean(), reasons: z.array(z.string()) })),
  costUsd: z.number().min(0),
  costCop: z.number().int().min(0),
  pricesCheckedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export type PymeEvalRun = z.infer<typeof pymeEvalRunSchema>

export const pymeResultsSchema = z.object({ runs: z.array(pymeEvalRunSchema).max(PYME_HISTORY_MAX) })

export type PymeResults = z.infer<typeof pymeResultsSchema>

export function addPymeRun(results: PymeResults, run: PymeEvalRun): PymeResults {
  return { runs: [run, ...results.runs].slice(0, PYME_HISTORY_MAX) }
}

export function latestPymeRun(results: PymeResults): PymeEvalRun | null {
  return [...results.runs].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null
}
