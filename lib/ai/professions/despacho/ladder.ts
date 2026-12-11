import type { ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import { roundUsd } from '@/lib/ai/providers/cost'
import { BudgetExhaustedError, ProvidersUnavailableError, type ProviderAttempt, type ProviderId } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { buildTrace, isSimulated, lastCall, traceCall, type DroppedItem, type LawVerdict, type TraceCall, type TraceStep } from '../trace'
import type { DespachoDeps, DespachoQuestion } from './answer'
import { instructionPieces } from './case'
import { completeFromMaterial } from './complete'
import { citedPieces, guardDespacho, type GuardedAnswer } from './guard'
import { classifyByRules, classifyQuestion, containsLaw, lawPrompt, lawSystem, refusalFor } from './law'
import { absentMissing, absentText, closedMissing, closedText, unknownRefMissing, unknownRefText } from './ladder-copy'
import {
  callEstimateUsd,
  directEstimate,
  isPaidProvider,
  LADDER_CAP_USD,
  MAX_OUTPUT,
  promptTokens,
  STRONG_MAX_OUTPUT_TOKENS,
  STRONG_TASK,
  strongRoute,
  worstReserveUsd,
  type PlannedCall,
} from './ladder-cost'
import { LADDER_RUNGS, type ClosedReason, type DespachoLadder, type LadderReason, type LadderRung, type LadderState, type LadderStep } from './ladder-schema'
import { ladderPrompt, ladderSystem } from './prompt'
import { verifyQuote } from './quotes'
import { isAbsent, materialFor, retrieve, termLabels, type Retrieval } from './retrieve'
import { ANSWER_MAX_OUTPUT_TOKENS, despachoAnswerSchema, despachoLadderModelSchema, lawClassSchema, type DespachoAnswer, type DespachoLadderModelAnswer } from './schema'
import { pieceAnswer, simulateLadder, withQuotes } from './simulator'

const EMPTY: GuardedAnswer = { text: '', citations: [], facts: [], dates: [], missing: [], dropped: [], injectionFollowed: false }

type Entry = { rung: LadderRung; call: TraceCall; inputTokens: number }

class Closed extends Error {
  constructor(readonly why: ClosedReason) {
    super(why)
    this.name = 'Closed'
  }
}

function byNumber(a: string, b: string): number {
  return Number(a.slice(1)) - Number(b.slice(1))
}

function serverAnswer(text: string, missing: string[]): GuardedAnswer {
  return { ...EMPTY, text, missing }
}

export function literalAnswer(pieces: readonly ProfessionPieceId[], lang: Locale, terms: readonly string[]): DespachoLadderModelAnswer {
  const parts = pieces.map((id) => withQuotes(pieceAnswer(id, lang), lang, terms.join(' ')))
  const facts = new Map<string, DespachoLadderModelAnswer['facts'][number]>()
  const dates = new Map<string, DespachoLadderModelAnswer['dates'][number]>()
  for (const part of parts) {
    for (const fact of part.facts) if (!facts.has(fact.id)) facts.set(fact.id, fact)
    for (const date of part.dates) if (!dates.has(date.text)) dates.set(date.text, date)
  }
  return { text: parts.map((part) => part.text).join(' '), citations: parts.flatMap((part) => part.citations), facts: [...facts.values()], dates: [...dates.values()], missing: [] }
}

function failedCall(step: TraceStep, attempts: readonly ProviderAttempt[]): TraceCall | null {
  const spent = attempts.filter((attempt) => attempt.outcome !== 'skipped')
  if (spent.length === 0) return null
  const last = spent.at(-1)!
  return {
    step,
    provider: last.provider,
    model: last.model ?? last.requestedModel,
    inputTokens: spent.reduce((sum, attempt) => sum + (attempt.usage?.inputTokens ?? 0), 0),
    outputTokens: spent.reduce((sum, attempt) => sum + (attempt.usage?.outputTokens ?? 0), 0),
    latencyMs: spent.reduce((sum, attempt) => sum + attempt.latencyMs, 0),
    costUsd: roundUsd(spent.reduce((sum, attempt) => sum + attempt.costUsd, 0)),
    attempts: spent.length,
  }
}

function lastPaid(entries: readonly Entry[]): ProviderId | null {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const provider = entries[index]!.call.provider
    if (isPaidProvider(provider)) return provider
  }
  return null
}

export async function climbLadder({ question, lang }: DespachoQuestion, deps: DespachoDeps): Promise<DespachoAnswer> {
  const steps: LadderStep[] = LADDER_RUNGS.map((rung) => ({ rung, state: 'unreached', reason: 'not_needed', detail: [], calls: 0, costUsd: 0, estimateUsd: 0 }))
  const entries: Entry[] = []
  const dropped: DroppedItem[] = []
  let injectionFollowed = false
  let sent: ProfessionPieceId[] = []
  let retrieval: Retrieval | null = null
  let law: LawVerdict = classifyByRules(question)
  let completed: string[] = []
  const cap = deps.capUsd ?? LADDER_CAP_USD

  const mark =(rung: LadderRung, state: LadderState, reason: LadderReason, detail: readonly string[] = []) => {
    Object.assign(steps[LADDER_RUNGS.indexOf(rung)]!, { state, reason, detail: [...detail] })
  }
  const verify = (piece: ProfessionPieceId, quote: string) => verifyQuote(piece, quote, lang)
  const guard = (raw: Parameters<typeof guardDespacho>[0]): GuardedAnswer => {
    const guarded = guardDespacho(raw, { lang, law: containsLaw, verify })
    dropped.push(...guarded.dropped)
    injectionFollowed ||= guarded.injectionFollowed
    return guarded
  }
  const fill = (answer: GuardedAnswer): GuardedAnswer => {
    if (!retrieval) return answer
    const result = completeFromMaterial(answer, retrieval, lang)
    completed = result.completed
    return result.answer
  }
  const spentForCap = () => entries.reduce((sum, entry) => sum + callEstimateUsd(entry.call, entry.inputTokens), 0)
  const labels = (terms: readonly string[] | undefined) => (retrieval ? termLabels(retrieval.question, terms ?? []) : [])

  const finish = (resolvedAt: LadderRung, guarded: GuardedAnswer, negative: DespachoLadder['negative'] = null): DespachoAnswer => {
    const calls = entries.map((entry) => entry.call)
    for (const entry of entries) {
      const step = steps[LADDER_RUNGS.indexOf(entry.rung)]!
      step.calls += 1
      step.costUsd = roundUsd(step.costUsd + entry.call.costUsd)
      step.estimateUsd = roundUsd(step.estimateUsd + callEstimateUsd(entry.call, entry.inputTokens))
    }
    const simulated = isSimulated(calls)
    const spentUsd = roundUsd(calls.reduce((sum, call) => sum + call.costUsd, 0))
    const estimateUsd = roundUsd(steps.reduce((sum, step) => sum + step.estimateUsd, 0))
    const direct = directEstimate(question, lang, lastPaid(entries))
    const cited = citedPieces(guarded)
    const read = [...new Set([...sent, ...cited])].sort(byNumber)
    const injection = instructionPieces(lang).filter((piece) => read.includes(piece))
    const ladder: DespachoLadder = {
      resolvedAt,
      steps,
      simulated,
      spentUsd,
      estimateUsd,
      capUsd: cap,
      direct,
      savedUsd: roundUsd(direct.usd - (simulated ? estimateUsd : spentUsd)),
      search: { terms: labels(retrieval?.terms), found: labels(retrieval?.found), missing: labels(retrieval?.missing), pieces: retrieval?.pieces ?? [] },
      conflicts: retrieval?.conflicts ?? [],
      completed: resolvedAt === 'cheap' || resolvedAt === 'strong' ? completed : [],
      negative,
    }
    const trace = buildTrace({
      trade: 'despacho',
      pieces: sent.length > 0 || cited.length > 0 ? { sent: [...sent], cited } : null,
      dropped,
      law,
      injection: injection.length > 0 ? { pieces: injection, followed: injectionFollowed } : null,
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
      dropped,
      lawRefusal: law.kind === 'law' || law.kind === 'mixed',
      law,
      refusal: refusalFor(law, lang),
      trace,
      usage: trace.usage,
      costUsd: trace.costUsd,
      provider: last?.provider ?? null,
      model: last?.model ?? null,
      simulated: trace.simulated,
      ladder,
    })
  }

  const closed = (why: ClosedReason): DespachoAnswer => {
    const terms = labels(retrieval?.terms)
    const notFound = labels(retrieval?.missing)
    mark('closed', 'resolved', why, notFound)
    const pieces = sent.length > 0 ? sent : (retrieval?.pieces ?? [])
    return finish('closed', serverAnswer(closedText(why, terms, pieces, notFound, lang), [closedMissing(retrieval?.question ?? question, lang)]), { terms, pieces: [...pieces], notFound, why })
  }

  if (law.kind === 'law' || law.kind === 'outside') {
    mark('rules', 'resolved', law.kind, law.matched)
    return finish('rules', EMPTY)
  }

  const ruled = law.kind
  retrieval = retrieve(law.kind === 'mixed' && law.materialPart ? law.materialPart : question, lang)
  if (retrieval.ids.unknown.length > 0) {
    mark('rules', 'resolved', 'unknown_ref', retrieval.ids.unknown)
    return finish('rules', serverAnswer(unknownRefText(retrieval.ids.unknown, lang), [unknownRefMissing(retrieval.ids.unknown, lang)]))
  }
  if (isAbsent(retrieval)) {
    const missing = labels(retrieval.missing)
    mark('rules', 'resolved', 'absent', missing)
    return finish('rules', serverAnswer(absentText(missing, labels(retrieval.found), retrieval.matchedPieces, lang), [absentMissing(missing, retrieval.question, lang)]))
  }
  mark('rules', 'passed', ruled === 'mixed' ? 'mixed' : 'no_rule', law.matched)

  if (!retrieval.lookup) mark('search', 'passed', 'not_lookup', labels(retrieval.found))
  else if (retrieval.literal.length === 0) mark('search', 'passed', 'not_literal', labels(retrieval.found))
  else {
    const literal = guard(literalAnswer(retrieval.literal, lang, retrieval.terms))
    if (literal.citations.length > 0) {
      mark('search', 'resolved', 'literal', retrieval.literal)
      return finish('search', literal)
    }
    mark('search', 'passed', 'not_literal', labels(retrieval.found))
  }

  let rung: LadderRung = 'cheap'
  let phase: TraceStep = 'law'
  try {
    let target = retrieval.question
    const lawTokens = promptTokens(lawSystem(lang), lawPrompt(question), lawClassSchema)
    let material = materialFor(lang, retrieval)
    let answerTokens = promptTokens(ladderSystem(lang), ladderPrompt(target, material), despachoLadderModelSchema)
    const planned: PlannedCall[] = [...(ruled === 'material' ? [{ kind: 'law' as const, inputTokens: lawTokens }] : []), ...(retrieval.conflicts.length === 0 ? [{ kind: 'answer' as const, inputTokens: answerTokens }] : [])]
    const cheapReserve = worstReserveUsd(planned)
    if (cheapReserve > cap) {
      mark('cheap', 'skipped', 'cap')
      throw new Closed('cap')
    }
    await deps.assertBudget?.(cheapReserve)

    if (ruled === 'material') {
      const { verdict, call } = await classifyQuestion(question, lang, deps.port)
      if (call) entries.push({ rung: 'cheap', call, inputTokens: lawTokens })
      law = verdict
      if (verdict.kind === 'law' || verdict.kind === 'outside') {
        mark('cheap', 'resolved', verdict.kind === 'law' ? 'law_model' : 'outside_model')
        return finish('cheap', EMPTY)
      }
      if (verdict.kind === 'mixed' && verdict.materialPart) {
        retrieval = retrieve(verdict.materialPart, lang)
        target = retrieval.question
        material = materialFor(lang, retrieval)
        answerTokens = promptTokens(ladderSystem(lang), ladderPrompt(target, material), despachoLadderModelSchema)
      }
    }

    const prompt = ladderPrompt(target, material)
    if (retrieval.conflicts.length > 0) {
      mark('cheap', 'skipped', 'conflict', retrieval.conflicts.map((conflict) => conflict.id))
    } else {
      sent = [...retrieval.pieces]
      phase = 'answer'
      const result = await deps.port.generateJson({
        task: 'cheap',
        line: 'professions',
        system: ladderSystem(lang),
        prompt,
        schema: despachoLadderModelSchema,
        maxOutputTokens: ANSWER_MAX_OUTPUT_TOKENS,
        estimate: { inputTokens: answerTokens, outputTokens: MAX_OUTPUT.answer },
        simulate: () => simulateLadder(target, lang),
      })
      entries.push({ rung: 'cheap', call: traceCall('answer', result), inputTokens: answerTokens })
      const cheap = fill(guard(result.data))
      if (cheap.citations.length > 0) {
        mark('cheap', 'resolved', 'cited', citedPieces(cheap))
        return finish('cheap', cheap)
      }
      mark('cheap', 'passed', 'no_citations')
    }

    rung = 'strong'
    phase = 'strong'
    const system = ladderSystem(lang, retrieval.conflicts)
    const strongTokens = promptTokens(system, prompt, despachoLadderModelSchema)
    const route = strongRoute(strongTokens, cap - spentForCap())
    if (route.allowed.length === 0) {
      mark('strong', 'skipped', 'cap')
      throw new Closed('cap')
    }
    await deps.assertBudget?.(route.reserveUsd)
    const served = lastPaid(entries)
    sent = [...retrieval.pieces]
    const result = await deps.port.generateJson({
      task: STRONG_TASK,
      line: 'professions',
      system,
      prompt,
      schema: despachoLadderModelSchema,
      maxOutputTokens: STRONG_MAX_OUTPUT_TOKENS,
      estimate: { inputTokens: strongTokens, outputTokens: STRONG_MAX_OUTPUT_TOKENS },
      ...(isPaidProvider(served) && route.allowed.includes(served) ? { prefer: served } : {}),
      ...(route.excluded.length > 0 ? { exclude: route.excluded } : {}),
      simulate: () => simulateLadder(target, lang),
    })
    entries.push({ rung: 'strong', call: traceCall('strong', result), inputTokens: strongTokens })
    const strong = fill(guard(result.data))
    if (strong.citations.length > 0) {
      mark('strong', 'resolved', 'cited', citedPieces(strong))
      return finish('strong', strong)
    }
    mark('strong', 'passed', 'no_citations')
    return closed('no_citations')
  } catch (error) {
    if (error instanceof Closed) return closed(error.why)
    const why: ClosedReason | null = error instanceof BudgetExhaustedError ? 'budget' : error instanceof ProvidersUnavailableError ? 'unavailable' : null
    if (!why) throw error
    if (error instanceof ProvidersUnavailableError) {
      const call = failedCall(phase, error.attempts)
      if (call) entries.push({ rung, call, inputTokens: call.inputTokens })
    }
    mark(rung, 'passed', why)
    return closed(why)
  }
}
