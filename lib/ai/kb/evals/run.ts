import { KB_BATTERY, type KbEvalCase } from '@/content/ailab/kb/evals/battery'
import { BudgetExhaustedError } from '@/lib/ai/providers/types'
import { answerQuestion, type KbDeps } from '../answer'
import { kbCorpus } from '../fragments'
import type { KbAnswer } from '../types'
import { gradeKbCase, summarizeKbRun, type KbCaseResult, type KbEvalRun } from './grade'

export type KbBatteryDeps = KbDeps & { now: () => Date; cases?: readonly KbEvalCase[]; log?: (line: string) => void }

function failedAnswer(item: KbEvalCase, error: unknown): KbAnswer {
  const name = error instanceof Error ? error.name : 'Error'
  return {
    lang: item.lang,
    text: `(${name})`,
    scope: 'empresa',
    citations: [],
    dropped: [],
    confidence: 'sin_evidencia',
    cause: 'sin_evidencia',
    warnings: [],
    notFound: [],
    trace: { steps: [], guards: [], totals: { ms: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, costCop: 0 } },
    usage: { inputTokens: 0, outputTokens: 0 },
    costUsd: 0,
    provider: null,
    model: null,
    simulated: false,
  }
}

export async function runKbBattery(deps: KbBatteryDeps): Promise<KbEvalRun> {
  const corpus = deps.corpus ?? kbCorpus()
  const results: KbCaseResult[] = []
  for (const item of deps.cases ?? KB_BATTERY) {
    let answer: KbAnswer
    let error: unknown = null
    try {
      answer = await answerQuestion({ question: item.question, lang: item.lang }, { ...deps, corpus })
    } catch (caught) {
      if (caught instanceof BudgetExhaustedError) throw caught
      error = caught
      answer = failedAnswer(item, caught)
    }
    const grade = gradeKbCase(item, answer, corpus)
    if (error) {
      grade.pass = false
      grade.reasons.unshift(`no respondió: ${error instanceof Error ? error.name : 'Error'}`)
    }
    results.push({ item, answer, grade })
    deps.log?.(`  ${grade.pass ? '✓' : '✗'} ${item.id} ${item.kind} (${item.lang}): ${answer.confidence}${grade.pass ? '' : ` · ${grade.reasons.join('; ')}`}`)
  }
  const at = deps.now().toISOString()
  return summarizeKbRun({ id: `kb-${at.replace(/[:.]/g, '-')}`, at }, results)
}
