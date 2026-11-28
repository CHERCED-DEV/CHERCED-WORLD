import { USD_TO_COP } from '@/lib/ai/pricing'
import type { KbFragment } from './fragments'
import type { KbHit } from './index'
import type { KbAction, KbGuard, KbLang, KbTrace, KbTraceStep } from './types'

export type KbTraceModelStep = Extract<KbTraceStep, { kind: 'modelo' }>

export type KbTraceBuilder = {
  search(query: string, lang: KbLang, hits: readonly KbHit[], ms: number, otherLanguage?: boolean): void
  read(fragments: readonly KbFragment[], ignored: number, ms: number): void
  model(step: Omit<KbTraceModelStep, 'kind'>): void
  guard(guard: KbGuard): void
  build(totalMs: number): KbTrace
}

function roundMs(ms: number): number {
  return Math.max(0, Math.round(ms))
}

export function roundUsd(usd: number): number {
  return Math.round(usd * 1_000_000) / 1_000_000
}

export function createTrace(): KbTraceBuilder {
  const steps: KbTraceStep[] = []
  const guards: KbGuard[] = []
  return {
    search(query, lang, hits, ms, otherLanguage = false) {
      steps.push({
        kind: 'buscar',
        query: query.slice(0, 200),
        lang,
        ms: roundMs(ms),
        otherLanguage,
        hits: hits.map((hit) => ({ id: hit.fragment.id, title: `${hit.fragment.docTitle} · ${hit.fragment.title}`, score: hit.score, current: hit.fragment.current, instructions: hit.fragment.instructions.length > 0 })),
      })
    },
    read(fragments, ignored, ms) {
      steps.push({ kind: 'leer', ms: roundMs(ms), ids: fragments.map((fragment) => fragment.id), ignored, instructions: fragments.filter((fragment) => fragment.instructions.length > 0).map((fragment) => fragment.id) })
    },
    model(step) {
      steps.push({ kind: 'modelo', ...step, ms: roundMs(step.ms), costUsd: roundUsd(step.costUsd) })
    },
    guard(guard) {
      guards.push(guard)
    },
    build(totalMs) {
      const models = steps.filter((item): item is KbTraceModelStep => item.kind === 'modelo')
      const inputTokens = models.reduce((sum, item) => sum + item.inputTokens, 0)
      const outputTokens = models.reduce((sum, item) => sum + item.outputTokens, 0)
      const costUsd = roundUsd(models.reduce((sum, item) => sum + item.costUsd, 0))
      return { steps, guards, totals: { ms: roundMs(totalMs), inputTokens, outputTokens, costUsd, costCop: Math.round(costUsd * USD_TO_COP * 100) / 100 } }
    },
  }
}

export function toolSteps(trace: Pick<KbTrace, 'steps'>): number {
  return trace.steps.filter((item) => item.kind === 'buscar' || item.kind === 'leer').length
}

export function modelActions(trace: Pick<KbTrace, 'steps'>): KbAction[] {
  return trace.steps.flatMap((item) => (item.kind === 'modelo' ? [item.action] : []))
}
