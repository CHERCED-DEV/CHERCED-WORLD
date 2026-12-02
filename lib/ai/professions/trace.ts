import { z } from 'zod'
import type { GenerateJsonResult, ProviderId, TokenUsage } from '@/lib/ai/providers/types'

export const PROFESSION_TRADES = ['despacho', 'obra'] as const

export type ProfessionTrade = (typeof PROFESSION_TRADES)[number]

export const LAW_KINDS = ['material', 'law', 'mixed', 'outside'] as const

export type LawKind = (typeof LAW_KINDS)[number]

export const DROP_REASONS = ['unknown_piece', 'unknown_relation', 'unknown_fact', 'unknown_status', 'unknown_certainty', 'law', 'injection', 'unverified_quote'] as const

export type DropReason = (typeof DROP_REASONS)[number]

export const DROP_KINDS = ['citation', 'fact', 'date', 'sentence', 'missing'] as const

export const TRACE_STEPS = ['law', 'answer', 'extract', 'strong'] as const

export type TraceStep = (typeof TRACE_STEPS)[number]

export const TRACE_PROVIDERS = ['gemini', 'claude', 'openai', 'simulator'] as const satisfies readonly ProviderId[]

const usageSchema = z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) })

export const droppedSchema = z.object({ kind: z.enum(DROP_KINDS), value: z.string(), reason: z.enum(DROP_REASONS) })

export type DroppedItem = z.infer<typeof droppedSchema>

export const lawVerdictSchema = z.object({
  kind: z.enum(LAW_KINDS),
  by: z.enum(['rules', 'model']),
  matched: z.array(z.string()),
  materialPart: z.string().nullable(),
  lawPart: z.string().nullable(),
})

export type LawVerdict = z.infer<typeof lawVerdictSchema>

export const traceCallSchema = z.object({
  step: z.enum(TRACE_STEPS),
  provider: z.enum(TRACE_PROVIDERS),
  model: z.string(),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  latencyMs: z.number().min(0),
  costUsd: z.number().min(0),
  attempts: z.number().int().min(0),
})

export type TraceCall = z.infer<typeof traceCallSchema>

export const validationTraceSchema = z.object({ entries: z.number().int().min(0), conversions: z.number().int().min(0), errors: z.number().int().min(0) })

export const professionTraceSchema = z.object({
  trade: z.enum(PROFESSION_TRADES),
  simulated: z.boolean(),
  pieces: z.object({ sent: z.array(z.string()), cited: z.array(z.string()) }).nullable(),
  dropped: z.array(droppedSchema),
  law: lawVerdictSchema.nullable(),
  injection: z.object({ pieces: z.array(z.string()), followed: z.boolean() }).nullable(),
  extraction: z.string().nullable(),
  validation: validationTraceSchema.nullable(),
  calls: z.array(traceCallSchema),
  usage: usageSchema,
  latencyMs: z.number().min(0),
  costUsd: z.number().min(0),
})

export type ProfessionTrace = z.infer<typeof professionTraceSchema>

export const EXTRACTION_TRACE_MAX = 4000

export function traceCall(step: TraceStep, result: Pick<GenerateJsonResult<unknown>, 'provider' | 'model' | 'usage' | 'latencyMs' | 'costUsd' | 'attempts'>): TraceCall {
  return {
    step,
    provider: result.provider,
    model: result.model,
    inputTokens: result.usage.inputTokens,
    outputTokens: result.usage.outputTokens,
    latencyMs: result.latencyMs,
    costUsd: result.costUsd,
    attempts: result.attempts.length,
  }
}

export function totalUsage(calls: readonly TraceCall[]): TokenUsage {
  return calls.reduce((sum, call) => ({ inputTokens: sum.inputTokens + call.inputTokens, outputTokens: sum.outputTokens + call.outputTokens }), { inputTokens: 0, outputTokens: 0 })
}

export function totalCost(calls: readonly TraceCall[]): number {
  return calls.reduce((sum, call) => sum + call.costUsd, 0)
}

export function totalLatency(calls: readonly TraceCall[]): number {
  return calls.reduce((sum, call) => sum + call.latencyMs, 0)
}

export function isSimulated(calls: readonly TraceCall[]): boolean {
  return calls.length > 0 && calls.every((call) => call.provider === 'simulator')
}

export function lastCall(calls: readonly TraceCall[]): TraceCall | null {
  return calls.at(-1) ?? null
}

export function clipExtraction(value: unknown): string {
  const text = JSON.stringify(value, null, 2)
  return text.length > EXTRACTION_TRACE_MAX ? `${text.slice(0, EXTRACTION_TRACE_MAX)}…` : text
}

export type TraceInput = Omit<ProfessionTrace, 'simulated' | 'usage' | 'latencyMs' | 'costUsd'>

export function buildTrace(input: TraceInput): ProfessionTrace {
  return { ...input, simulated: isSimulated(input.calls), usage: totalUsage(input.calls), latencyMs: totalLatency(input.calls), costUsd: totalCost(input.calls) }
}

export function withoutLatency(trace: ProfessionTrace): ProfessionTrace {
  return { ...trace, latencyMs: 0, calls: trace.calls.map((call) => ({ ...call, latencyMs: 0 })) }
}
