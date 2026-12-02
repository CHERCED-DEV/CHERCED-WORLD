import type { z } from 'zod'
import { costUsd, estimateTokens, reservationCostUsd, roundUsd } from '@/lib/ai/providers/cost'
import { modelFor } from '@/lib/ai/providers/models'
import { jsonSchemaOf } from '@/lib/ai/providers/schema'
import { PAID_PROVIDERS, type ModelTask, type PaidProviderId, type ProviderId, type TokenUsage } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { DESPACHO_LADDER_CAP_USD } from '../limits'
import type { TraceCall, TraceStep } from '../trace'
import { answerPrompt, answerSystem } from './prompt'
import { ANSWER_MAX_OUTPUT_TOKENS, despachoModelSchema, LAW_MAX_OUTPUT_TOKENS } from './schema'

export const LADDER_CAP_USD = DESPACHO_LADDER_CAP_USD

export const REFERENCE_PROVIDER: PaidProviderId = 'gemini'

export const STRONG_TASK: ModelTask = 'strong'

export const STRONG_MAX_OUTPUT_TOKENS = ANSWER_MAX_OUTPUT_TOKENS

export const DIRECT_OUTPUT_TOKENS = 800

export const TYPICAL_OUTPUT: Readonly<Record<'law' | 'answer' | 'strong', number>> = { law: 60, answer: 700, strong: 800 }

export const MAX_OUTPUT: Readonly<Record<'law' | 'answer' | 'strong', number>> = { law: LAW_MAX_OUTPUT_TOKENS, answer: ANSWER_MAX_OUTPUT_TOKENS, strong: STRONG_MAX_OUTPUT_TOKENS }

const TASK_OF: Readonly<Record<'law' | 'answer' | 'strong', ModelTask>> = { law: 'cheap', answer: 'cheap', strong: STRONG_TASK }

export type LadderCallKind = keyof typeof TASK_OF

export type PlannedCall = { kind: LadderCallKind; inputTokens: number }

export function promptTokens(system: string, prompt: string, schema: z.ZodType<unknown>): number {
  return estimateTokens(system + prompt + JSON.stringify(jsonSchemaOf(schema)))
}

export function isPaidProvider(provider: ProviderId | null | undefined): provider is PaidProviderId {
  return provider !== null && provider !== undefined && (PAID_PROVIDERS as readonly string[]).includes(provider)
}

export function referenceUsd(provider: PaidProviderId, task: ModelTask, usage: TokenUsage): number {
  return costUsd(modelFor(provider, task), usage) ?? 0
}

export function reserveUsd(provider: PaidProviderId, task: ModelTask, usage: TokenUsage): number {
  return reservationCostUsd(modelFor(provider, task), usage) ?? Number.POSITIVE_INFINITY
}

export function worstReserveUsd(calls: readonly PlannedCall[], providers: readonly PaidProviderId[] = PAID_PROVIDERS): number {
  let total = 0
  for (const call of calls) {
    const usage = { inputTokens: call.inputTokens, outputTokens: MAX_OUTPUT[call.kind] }
    total += Math.max(0, ...providers.map((provider) => reserveUsd(provider, TASK_OF[call.kind], usage)).filter(Number.isFinite))
  }
  return roundUsd(total)
}

export type StrongRoute = { allowed: PaidProviderId[]; excluded: PaidProviderId[]; reserveUsd: number }

export function strongRoute(inputTokens: number, roomUsd: number): StrongRoute {
  const usage = { inputTokens, outputTokens: STRONG_MAX_OUTPUT_TOKENS }
  const allowed: PaidProviderId[] = []
  const excluded: PaidProviderId[] = []
  for (const provider of PAID_PROVIDERS) {
    if (reserveUsd(provider, STRONG_TASK, usage) <= roomUsd) allowed.push(provider)
    else excluded.push(provider)
  }
  return { allowed, excluded, reserveUsd: worstReserveUsd([{ kind: 'strong', inputTokens }], allowed) }
}

export function kindOfStep(step: TraceStep): LadderCallKind {
  if (step === 'law') return 'law'
  if (step === 'strong') return 'strong'
  return 'answer'
}

export function callEstimateUsd(call: TraceCall, inputTokens: number): number {
  if (isPaidProvider(call.provider)) return call.costUsd
  const kind = kindOfStep(call.step)
  return roundUsd(referenceUsd(REFERENCE_PROVIDER, TASK_OF[kind], { inputTokens, outputTokens: TYPICAL_OUTPUT[kind] }))
}

export type DirectEstimate = { provider: PaidProviderId; model: string; inputTokens: number; outputTokens: number; usd: number }

export function directEstimate(question: string, lang: Locale, served: ProviderId | null): DirectEstimate {
  const provider = isPaidProvider(served) ? served : REFERENCE_PROVIDER
  const model = modelFor(provider, STRONG_TASK)
  const inputTokens = promptTokens(answerSystem(lang), answerPrompt(question, lang), despachoModelSchema)
  const usage = { inputTokens, outputTokens: DIRECT_OUTPUT_TOKENS }
  return { provider, model, inputTokens, outputTokens: DIRECT_OUTPUT_TOKENS, usd: roundUsd(costUsd(model, usage) ?? 0) }
}
