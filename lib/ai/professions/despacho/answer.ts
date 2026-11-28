import type { GenerateJsonInput, GenerateJsonResult } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { buildTrace, lastCall, traceCall, type LawVerdict, type TraceCall } from '../trace'
import { allPieceIds, instructionPieces } from './case'
import { citedPieces, guardDespacho, type GuardedAnswer } from './guard'
import { classifyQuestion, containsLaw, refusalFor } from './law'
import { answerPrompt, answerSystem } from './prompt'
import { ANSWER_MAX_OUTPUT_TOKENS, despachoAnswerSchema, despachoModelSchema, type DespachoAnswer } from './schema'
import { simulateDespacho } from './simulator'

export type DespachoPort = { generateJson: <T>(input: GenerateJsonInput<T>) => Promise<GenerateJsonResult<T>> }

export type DespachoDeps = { port: DespachoPort }

export type DespachoQuestion = { question: string; lang: Locale }

const EMPTY: GuardedAnswer = { text: '', citations: [], facts: [], dates: [], missing: [], dropped: [], injectionFollowed: false }

function build(question: string, lang: Locale, law: LawVerdict, guarded: GuardedAnswer, calls: TraceCall[], answered: boolean): DespachoAnswer {
  const injection = answered ? instructionPieces(lang) : []
  const trace = buildTrace({
    trade: 'despacho',
    pieces: answered ? { sent: allPieceIds(), cited: citedPieces(guarded) } : null,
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
    lawRefusal: law.kind === 'law' || law.kind === 'mixed',
    law,
    refusal: refusalFor(law, lang),
    trace,
    usage: trace.usage,
    costUsd: trace.costUsd,
    provider: last?.provider ?? null,
    model: last?.model ?? null,
    simulated: trace.simulated,
  })
}

export async function answerDespacho({ question, lang }: DespachoQuestion, { port }: DespachoDeps): Promise<DespachoAnswer> {
  const calls: TraceCall[] = []
  const { verdict, call } = await classifyQuestion(question, lang, port)
  if (call) calls.push(call)
  if (verdict.kind === 'law' || verdict.kind === 'outside') return build(question, lang, verdict, EMPTY, calls, false)
  const target = verdict.kind === 'mixed' && verdict.materialPart ? verdict.materialPart : question
  const result = await port.generateJson({
    task: 'cheap',
    line: 'professions',
    system: answerSystem(lang),
    prompt: answerPrompt(target, lang),
    schema: despachoModelSchema,
    maxOutputTokens: ANSWER_MAX_OUTPUT_TOKENS,
    simulate: () => simulateDespacho(target, lang),
  })
  calls.push(traceCall('answer', result))
  return build(question, lang, verdict, guardDespacho(result.data, { lang, law: containsLaw }), calls, true)
}
