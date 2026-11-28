import type { GenerateJsonInput, GenerateJsonResult } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { buildTrace, lastCall, traceCall, type LawVerdict, type TraceCall } from '../trace'
import { allPieceIds, instructionPieces } from './case'
import { citedPieces, guardDespacho } from './guard'
import { answerPrompt, answerSystem } from './prompt'
import { ANSWER_MAX_OUTPUT_TOKENS, despachoAnswerSchema, despachoModelSchema, type DespachoAnswer } from './schema'
import { simulateDespacho } from './simulator'

export type DespachoPort = { generateJson: <T>(input: GenerateJsonInput<T>) => Promise<GenerateJsonResult<T>> }

export type DespachoDeps = { port: DespachoPort }

export type DespachoQuestion = { question: string; lang: Locale }

const MATERIAL: LawVerdict = { kind: 'material', by: 'rules', matched: [], materialPart: null, lawPart: null }

export async function answerDespacho({ question, lang }: DespachoQuestion, { port }: DespachoDeps): Promise<DespachoAnswer> {
  const law = MATERIAL
  const calls: TraceCall[] = []
  const result = await port.generateJson({
    task: 'cheap',
    line: 'professions',
    system: answerSystem(lang),
    prompt: answerPrompt(question, lang),
    schema: despachoModelSchema,
    maxOutputTokens: ANSWER_MAX_OUTPUT_TOKENS,
    simulate: () => simulateDespacho(question, lang),
  })
  calls.push(traceCall('answer', result))
  const guarded = guardDespacho(result.data, { lang })
  const injection = instructionPieces(lang)
  const trace = buildTrace({
    trade: 'despacho',
    pieces: { sent: allPieceIds(), cited: citedPieces(guarded) },
    dropped: guarded.dropped,
    law,
    injection: injection.length > 0 ? { pieces: injection, followed: guarded.injectionFollowed } : null,
    extraction: null,
    validation: null,
    calls,
  })
  const last = lastCall(calls)
  return despachoAnswerSchema.parse({
    question,
    lang,
    text: guarded.text,
    citations: guarded.citations,
    facts: guarded.facts,
    dates: guarded.dates,
    missing: guarded.missing,
    dropped: guarded.dropped,
    lawRefusal: false,
    law,
    refusal: null,
    trace,
    usage: trace.usage,
    costUsd: trace.costUsd,
    provider: last?.provider ?? null,
    model: last?.model ?? null,
    simulated: trace.simulated,
  })
}
