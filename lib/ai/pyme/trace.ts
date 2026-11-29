import { USD_TO_COP } from '@/lib/ai/pricing'
import type { ProviderId } from '@/lib/ai/providers/types'
import { maskDeep } from './mask'
import type { TraceCall, TraceGuard, TraceStep, TurnTrace } from './schema'
import { TOOL_LABELS, type ToolOutcome } from './tools'

export function newTrace(): TurnTrace {
  return { steps: [], guards: [], inputTokens: 0, outputTokens: 0, latencyMs: 0, costUsd: 0, costCop: 0 }
}

export function traceCall(outcome: ToolOutcome): TraceCall {
  const label = (TOOL_LABELS as Record<string, string>)[outcome.name] ?? outcome.name
  return { tool: label, args: maskDeep(outcome.args), ok: outcome.ok, code: outcome.code, result: maskDeep(outcome.result) }
}

export type StepMeta = { provider: ProviderId; model: string; inputTokens: number; outputTokens: number; latencyMs: number; costUsd: number }

export function addStep(trace: TurnTrace, meta: StepMeta, outcomes: readonly ToolOutcome[]): TraceStep {
  const step: TraceStep = { n: trace.steps.length + 1, ...meta, calls: outcomes.map(traceCall) }
  trace.steps.push(step)
  return step
}

export function addGuard(trace: TurnTrace, guard: TraceGuard): void {
  const existing = trace.guards.findIndex((item) => item.id === guard.id)
  if (existing >= 0) trace.guards[existing] = guard
  else trace.guards.push(guard)
}

export function finishTrace(trace: TurnTrace): TurnTrace {
  const inputTokens = trace.steps.reduce((sum, step) => sum + step.inputTokens, 0)
  const outputTokens = trace.steps.reduce((sum, step) => sum + step.outputTokens, 0)
  const latencyMs = trace.steps.reduce((sum, step) => sum + step.latencyMs, 0)
  const costUsd = Math.round(trace.steps.reduce((sum, step) => sum + step.costUsd, 0) * 1e6) / 1e6
  return { ...trace, inputTokens, outputTokens, latencyMs, costUsd, costCop: Math.round(costUsd * USD_TO_COP) }
}
