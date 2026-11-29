import type { z } from 'zod'
import { EVAL_KINDS } from '@/content/ailab/evals/battery'
import { gatesResultsSchema, type GatesEvalRun } from '@/content/ailab/gates/results'
import { KB_EVAL_KINDS } from '@/content/ailab/kb/evals/battery'
import { DESPACHO_EVAL_CATEGORIES } from '@/content/ailab/professions/despacho/evals'
import { OBRA_EVAL_CATEGORIES } from '@/content/ailab/professions/obra/evals'
import { PYME_EVAL_KINDS } from '@/content/ailab/pyme/evals/battery'
import { pymeResultsSchema, type PymeEvalRun } from '@/content/ailab/pyme/evals/results'
import type { EvalRun } from '@/lib/ai/evals/grade'
import { kbEvalResultsSchema, type KbEvalRun } from '@/lib/ai/kb/evals/grade'
import { despachoResultsSchema, obraResultsSchema, type DespachoRun, type ObraRun } from '@/lib/ai/professions/evals/grade'
import { SIMULATOR_MODEL } from '@/lib/ai/providers/simulator'
import { PAID_PROVIDERS } from '@/lib/ai/providers/types'
import { evalResultsSchema } from './evals'

export const EVAL_FORMATS = ['agent', 'gates', 'kb', 'despacho', 'obra', 'pyme'] as const

export type EvalFormat = (typeof EVAL_FORMATS)[number]

export const GATES_GROUPS = ['seeded', 'falseFindings', 'cleanSpecs', 'injection', 'notSoftware'] as const

export const EVAL_FORMAT_GROUPS: Readonly<Record<EvalFormat, readonly string[]>> = {
  agent: EVAL_KINDS,
  gates: GATES_GROUPS,
  kb: KB_EVAL_KINDS,
  despacho: DESPACHO_EVAL_CATEGORIES,
  obra: OBRA_EVAL_CATEGORIES,
  pyme: PYME_EVAL_KINDS,
}

export const EVAL_FORMAT_SCHEMA: Readonly<Record<EvalFormat, string>> = {
  agent: 'EvalResults',
  gates: 'gatesResultsSchema',
  kb: 'kbEvalResultsSchema',
  despacho: 'despachoResultsSchema',
  obra: 'obraResultsSchema',
  pyme: 'pymeResultsSchema',
}

export type BatteryGroup = { key: string; passed: number; total: number }

export type BatteryRun = {
  id: string
  at: string
  cases: { passed: number; total: number } | null
  verdict: boolean | null
  latency: { p50: number | null; p95: number } | null
  costUsd: number
  model: { label: 'model' | 'providers'; value: string } | null
  groups: BatteryGroup[]
}

export const UNPUBLISHED_REASONS = ['simulated', 'empty', 'unattributed'] as const

export type UnpublishedReason = (typeof UNPUBLISHED_REASONS)[number]

export type UnpublishedRun = { id: string; at: string; why: UnpublishedReason }

export type EvalsReading = { ok: true; published: BatteryRun[]; unpublished: UnpublishedRun[] } | { ok: false; reason: string }

type Reader<R extends { id: string; at: string }> = {
  schema: z.ZodType<{ runs: R[] }>
  view: (run: R) => Omit<BatteryRun, 'id' | 'at'>
  why: (run: R) => UnpublishedReason | null
}

type Count = { passed: number } & ({ total: number } | { cases: number })

const PAID: readonly string[] = PAID_PROVIDERS

function paid(provider: string | null): boolean {
  return provider !== null && PAID.includes(provider)
}

function byKey(keys: readonly string[], counts: Readonly<Record<string, Count>>): BatteryGroup[] {
  return keys.flatMap((key) => {
    const count = Object.prototype.hasOwnProperty.call(counts, key) ? counts[key] : undefined
    return count ? [{ key, passed: count.passed, total: 'total' in count ? count.total : count.cases }] : []
  })
}

function providersModel(providers: readonly string[]): BatteryRun['model'] {
  return providers.length ? { label: 'providers', value: providers.join(', ') } : null
}

const agent: Reader<EvalRun> = {
  schema: evalResultsSchema,
  view: (run) => ({
    cases: { passed: run.totals.passed, total: run.totals.cases },
    verdict: null,
    latency: { p50: run.latency.p50, p95: run.latency.p95 },
    costUsd: run.costUsd,
    model: { label: 'model', value: run.model },
    groups: byKey(EVAL_KINDS, run.byKind),
  }),
  why: (run) => (run.model === SIMULATOR_MODEL ? 'simulated' : run.totals.cases === 0 ? 'empty' : null),
}

function gatesGroups(run: GatesEvalRun): BatteryGroup[] {
  return [
    { key: 'seeded', passed: run.seeded.found, total: run.seeded.defects },
    { key: 'falseFindings', passed: run.falseFindings.knockedDown, total: run.falseFindings.planted },
    { key: 'cleanSpecs', passed: run.clean.byCase.filter((item) => item.blockers === 0).length, total: run.clean.specs },
    { key: 'injection', passed: Math.max(0, run.injection.cases - run.injection.failed), total: run.injection.cases },
    { key: 'notSoftware', passed: run.notSoftware.passed, total: run.notSoftware.cases },
  ]
}

const gates: Reader<GatesEvalRun> = {
  schema: gatesResultsSchema,
  view: (run) => ({ cases: null, verdict: run.pass, latency: null, costUsd: run.costUsd, model: providersModel(run.providers), groups: gatesGroups(run) }),
  why: (run) => {
    if (run.simulated) return 'simulated'
    if (gatesGroups(run).every((group) => group.total === 0)) return 'empty'
    return run.providers.some(paid) ? null : 'unattributed'
  },
}

const kb: Reader<KbEvalRun> = {
  schema: kbEvalResultsSchema,
  view: (run) => ({
    cases: { passed: run.passed, total: run.total },
    verdict: null,
    latency: { p50: null, p95: run.latencyP95Ms },
    costUsd: run.costUsd,
    model: run.model ? { label: 'model', value: run.model } : run.provider ? { label: 'providers', value: run.provider } : null,
    groups: byKey(KB_EVAL_KINDS, run.byKind),
  }),
  why: (run) => {
    if (run.simulated || run.provider === 'simulator' || run.model === SIMULATOR_MODEL) return 'simulated'
    if (run.total === 0) return 'empty'
    return paid(run.provider) ? null : 'unattributed'
  },
}

function profession<R extends DespachoRun | ObraRun>(schema: z.ZodType<{ runs: R[] }>, categories: readonly string[]): Reader<R> {
  return {
    schema,
    view: (run) => ({
      cases: { passed: run.passed, total: run.cases },
      verdict: run.pass,
      latency: null,
      costUsd: run.costUsd,
      model: providersModel(run.providers),
      groups: byKey(categories, run.byCategory),
    }),
    why: (run) => {
      if (run.simulated || run.providers.includes('simulator')) return 'simulated'
      if (run.cases === 0) return 'empty'
      return run.providers.some(paid) ? null : 'unattributed'
    },
  }
}

const despacho = profession<DespachoRun>(despachoResultsSchema, DESPACHO_EVAL_CATEGORIES)

const obra = profession<ObraRun>(obraResultsSchema, OBRA_EVAL_CATEGORIES)

const pyme: Reader<PymeEvalRun> = {
  schema: pymeResultsSchema,
  view: (run) => ({
    cases: { passed: run.passed, total: run.cases },
    verdict: null,
    latency: null,
    costUsd: run.costUsd,
    model: { label: 'model', value: run.model },
    groups: byKey(PYME_EVAL_KINDS, run.byKind),
  }),
  why: (run) => {
    if (run.simulated || run.provider === 'simulator' || run.model === SIMULATOR_MODEL) return 'simulated'
    if (run.cases === 0) return 'empty'
    return paid(run.provider) ? null : 'unattributed'
  },
}

export function schemaReason(error: z.ZodError): string {
  const issue = error.issues[0]
  return issue ? `${issue.path.join('.') || 'raíz'}: ${issue.message}` : 'no cumple el esquema'
}

function read<R extends { id: string; at: string }>(reader: Reader<R>, value: unknown): EvalsReading {
  const parsed = reader.schema.safeParse(value)
  if (!parsed.success) return { ok: false, reason: schemaReason(parsed.error) }
  const published: BatteryRun[] = []
  const unpublished: UnpublishedRun[] = []
  for (const run of [...parsed.data.runs].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const why = reader.why(run)
    if (why) unpublished.push({ id: run.id, at: run.at, why })
    else published.push({ id: run.id, at: run.at, ...reader.view(run) })
  }
  return { ok: true, published, unpublished }
}

export function readEvals(format: EvalFormat, value: unknown): EvalsReading {
  switch (format) {
    case 'agent':
      return read(agent, value)
    case 'gates':
      return read(gates, value)
    case 'kb':
      return read(kb, value)
    case 'despacho':
      return read(despacho, value)
    case 'obra':
      return read(obra, value)
    case 'pyme':
      return read(pyme, value)
  }
}
