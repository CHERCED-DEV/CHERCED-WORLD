import { z } from 'zod'
import { TRACE_PROVIDERS } from '../trace'

export const LADDER_RUNGS = ['rules', 'search', 'cheap', 'strong', 'closed'] as const

export type LadderRung = (typeof LADDER_RUNGS)[number]

export const LADDER_STATES = ['resolved', 'passed', 'skipped', 'unreached'] as const

export type LadderState = (typeof LADDER_STATES)[number]

export const LADDER_REASONS = [
  'law',
  'outside',
  'unknown_ref',
  'absent',
  'mixed',
  'no_rule',
  'literal',
  'not_lookup',
  'not_literal',
  'cited',
  'law_model',
  'outside_model',
  'no_citations',
  'conflict',
  'cap',
  'budget',
  'unavailable',
  'not_needed',
] as const

export type LadderReason = (typeof LADDER_REASONS)[number]

export const CLOSED_REASONS = ['no_citations', 'cap', 'budget', 'unavailable'] as const satisfies readonly LadderReason[]

export type ClosedReason = (typeof CLOSED_REASONS)[number]

const usd = z.number().min(0)

export const ladderStepSchema = z.object({
  rung: z.enum(LADDER_RUNGS),
  state: z.enum(LADDER_STATES),
  reason: z.enum(LADDER_REASONS),
  detail: z.array(z.string()),
  calls: z.number().int().min(0),
  costUsd: usd,
  estimateUsd: usd,
})

export type LadderStep = z.infer<typeof ladderStepSchema>

export const ladderSchema = z.object({
  resolvedAt: z.enum(LADDER_RUNGS),
  steps: z.array(ladderStepSchema).length(LADDER_RUNGS.length),
  simulated: z.boolean(),
  spentUsd: usd,
  estimateUsd: usd,
  capUsd: usd,
  direct: z.object({ provider: z.enum(TRACE_PROVIDERS), model: z.string(), inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0), usd }),
  savedUsd: z.number(),
  search: z.object({ terms: z.array(z.string()), found: z.array(z.string()), missing: z.array(z.string()), pieces: z.array(z.string()) }),
  conflicts: z.array(z.object({ id: z.string(), pieces: z.array(z.string()) })),
  completed: z.array(z.string()).default([]),
  negative: z.object({ terms: z.array(z.string()), pieces: z.array(z.string()), notFound: z.array(z.string()), why: z.enum(CLOSED_REASONS) }).nullable(),
})

export type DespachoLadder = z.infer<typeof ladderSchema>

export function rungNumber(rung: LadderRung): number {
  return LADDER_RUNGS.indexOf(rung) + 1
}

export function ladderBasisUsd(ladder: Pick<DespachoLadder, 'simulated' | 'spentUsd' | 'estimateUsd'>): number {
  return ladder.simulated ? ladder.estimateUsd : ladder.spentUsd
}
