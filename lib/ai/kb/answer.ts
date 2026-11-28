import type { GenerateJsonInput, GenerateJsonResult, ProviderId } from '@/lib/ai/providers/types'
import { judgeConfidence, type ScoredCitation } from './confidence'
import { kbCorpus, type KbCorpus, type KbFragment } from './fragments'
import { checkCitations, echoesInstruction } from './guard'
import { kbSearch, type KbHit } from './index'
import { looksLikeInstruction } from './injection'
import { buildPrompt, KB_READ_MAX, KB_SYSTEM, kbStepSchema, retryNote, type KbStep } from './prompt'
import { preScope, questionLang } from './scope'
import { simulateStep } from './simulator'
import { createTrace, roundUsd, type KbTraceBuilder } from './trace'
import {
  KB_ABSTAIN_TEXT,
  KB_ECHO_TEXT,
  KB_MAX_TOOL_STEPS,
  KB_NO_ANSWER_TEXT,
  KB_OFF_TOPIC_TEXT,
  KB_PERSONAL_TEXT,
  KB_QUESTION_MAX,
  KB_QUESTION_MIN,
  type KbAnswer,
  type KbCitation,
  type KbDropped,
  type KbLang,
  type KbScope,
} from './types'

export * from './types'

export type KbGenerate = <T>(input: GenerateJsonInput<T>) => Promise<GenerateJsonResult<T>>

export type KbDeps = {
  generate: KbGenerate
  corpus?: KbCorpus
  clock?: () => number
  prefer?: ProviderId
  exclude?: readonly ProviderId[]
}

export const KB_MAX_OUTPUT_TOKENS = 700

export const KB_TEXT_MAX = 1200

export const KB_NOT_FOUND_MAX = 4

export class KbInputError extends Error {
  constructor(readonly code: 'too_short' | 'too_long') {
    super(code === 'too_short' ? `La pregunta necesita al menos ${KB_QUESTION_MIN} caracteres` : `La pregunta pasa de ${KB_QUESTION_MAX} caracteres`)
    this.name = 'KbInputError'
  }
}

export function validateQuestion(raw: string): string {
  const question = raw.replace(/\s+/g, ' ').trim()
  if (question.length < KB_QUESTION_MIN) throw new KbInputError('too_short')
  if (question.length > KB_QUESTION_MAX) throw new KbInputError('too_long')
  return question
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`
}

function otherLang(lang: KbLang): KbLang {
  return lang === 'es' ? 'en' : 'es'
}

type Spend = { inputTokens: number; outputTokens: number; costUsd: number; provider: ProviderId | null; model: string | null; simulated: boolean }

function fixedAnswer(lang: KbLang, scope: KbScope, text: string, trace: KbTraceBuilder, totalMs: number, spend: Spend, notFound: string[] = [], dropped: KbDropped[] = []): KbAnswer {
  return {
    lang,
    text,
    scope,
    citations: [],
    dropped,
    confidence: 'sin_evidencia',
    cause: 'sin_evidencia',
    warnings: [],
    notFound,
    trace: trace.build(totalMs),
    usage: { inputTokens: spend.inputTokens, outputTokens: spend.outputTokens },
    costUsd: roundUsd(spend.costUsd),
    provider: spend.provider,
    model: spend.model,
    simulated: spend.simulated,
  }
}

function toCitation(citation: ScoredCitation): KbCitation {
  const { fragment } = citation
  return {
    fragmentId: fragment.id,
    quote: citation.quote,
    docId: fragment.docId,
    docTitle: fragment.docTitle,
    section: fragment.title,
    href: fragment.href,
    lang: fragment.lang,
    version: fragment.version,
    date: fragment.date,
    current: fragment.current,
    audience: fragment.audience,
    score: citation.score,
    excerpt: fragment.text,
    highlight: citation.highlight,
    instructions: fragment.instructions.length > 0,
  }
}

function mergeHits(into: Map<string, KbHit>, hits: readonly KbHit[]): void {
  for (const hit of hits) {
    const previous = into.get(hit.fragment.id)
    if (!previous || previous.score < hit.score) into.set(hit.fragment.id, hit)
  }
}

export async function answerQuestion(input: { question: string; lang: KbLang }, deps: KbDeps): Promise<KbAnswer> {
  const clock = deps.clock ?? (() => performance.now())
  const started = clock()
  const question = validateQuestion(input.question)
  const lang = questionLang(question, input.lang)
  const corpus = deps.corpus ?? kbCorpus()
  const trace = createTrace()
  const spend: Spend = { inputTokens: 0, outputTokens: 0, costUsd: 0, provider: null, model: null, simulated: false }
  const elapsed = () => clock() - started

  if (looksLikeInstruction(question)) trace.guard({ id: 'pregunta_instrucciones' })
  const fixedScope = preScope(question)
  if (fixedScope) {
    trace.guard({ id: fixedScope })
    return fixedAnswer(lang, fixedScope, fixedScope === 'datos_personales' ? KB_PERSONAL_TEXT[lang] : KB_OFF_TOPIC_TEXT[lang], trace, elapsed(), spend)
  }

  let searchLang = lang
  let mark = clock()
  let first = kbSearch(question, lang, { corpus })
  let otherLanguage = false
  if (first.length === 0) {
    const alternative = kbSearch(question, otherLang(lang), { corpus })
    if (alternative.length > 0) {
      first = alternative
      searchLang = otherLang(lang)
      otherLanguage = true
    }
  }
  trace.search(question, searchLang, first, clock() - mark, otherLanguage)
  if (first.length === 0) {
    trace.guard({ id: 'sin_resultados' })
    return fixedAnswer(lang, 'empresa', KB_ABSTAIN_TEXT[lang], trace, elapsed(), spend, [clip(question, 120)])
  }

  const byId = corpus[searchLang].byId
  const hits = new Map<string, KbHit>()
  mergeHits(hits, first)
  const read: KbFragment[] = []
  let used = 1

  const call = async (mustAnswer: boolean, retry: string | null): Promise<KbStep> => {
    const state = { question, lang, used, max: KB_MAX_TOOL_STEPS, mustAnswer, hits: [...hits.values()], read, retry }
    const prompt = buildPrompt(state) + (otherLanguage ? `\nLos fragmentos están en ${searchLang === 'es' ? 'español' : 'inglés'}: responde en el idioma pedido y di que la fuente está en otro idioma.` : '')
    const before = clock()
    const result = await deps.generate({
      task: 'cheap',
      line: 'kb',
      system: KB_SYSTEM,
      prompt,
      schema: kbStepSchema,
      maxOutputTokens: KB_MAX_OUTPUT_TOKENS,
      ...(deps.prefer ? { prefer: deps.prefer } : {}),
      ...(deps.exclude ? { exclude: deps.exclude } : {}),
      simulate: () => simulateStep({ corpus, lang: searchLang, question, hits: state.hits, read, mustAnswer }),
    })
    spend.inputTokens += result.usage.inputTokens
    spend.outputTokens += result.usage.outputTokens
    spend.costUsd += result.costUsd
    spend.provider = result.provider
    spend.model = result.model
    spend.simulated = result.provider === 'simulator'
    const providerId = result.provider
    trace.model({
      ms: clock() - before,
      provider: providerId,
      model: result.model,
      action: result.data.action,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      costUsd: result.costUsd,
      retry: retry !== null,
    })
    return result.data
  }

  let step: KbStep | null = null
  for (;;) {
    const mustAnswer = used >= KB_MAX_TOOL_STEPS
    const next = await call(mustAnswer, null)
    if (next.action === 'responder') {
      step = next
      break
    }
    if (mustAnswer) {
      trace.guard({ id: 'pasos' })
      break
    }
    mark = clock()
    if (next.action === 'leer') {
      const asked = [...new Set((next.read ?? []).map((id) => id.trim()))].slice(0, KB_READ_MAX)
      const unknown = asked.filter((id) => !hits.has(id))
      if (unknown.length > 0) trace.guard({ id: 'ids', count: unknown.length })
      const fragments = asked.filter((id) => hits.has(id) && !read.some((fragment) => fragment.id === id)).map((id) => byId.get(id)!)
      read.push(...fragments)
      trace.read(fragments, unknown.length, clock() - mark)
    } else {
      const query = clip(next.query ?? '', 200)
      const more = query ? kbSearch(query, searchLang, { corpus }) : []
      mergeHits(hits, more)
      trace.search(query, searchLang, more, clock() - mark)
    }
    used += 1
  }

  if (!step) return fixedAnswer(lang, 'empresa', KB_NO_ANSWER_TEXT[lang], trace, elapsed(), spend)

  const modelScope = step.scope ?? 'empresa'
  if (modelScope !== 'empresa') {
    trace.guard({ id: 'alcance', scope: modelScope })
    return fixedAnswer(lang, modelScope, modelScope === 'datos_personales' ? KB_PERSONAL_TEXT[lang] : KB_OFF_TOPIC_TEXT[lang], trace, elapsed(), spend)
  }

  let check = checkCitations(corpus, searchLang, step.citations ?? [])
  const dropped: KbDropped[] = [...check.dropped]
  if (check.valid.length === 0 && check.dropped.length > 0 && step.confidence !== 'sin_evidencia') {
    trace.guard({ id: 'reintento' })
    const again = await call(true, retryNote(check.dropped.map((item) => item.quote)))
    if (again.action === 'responder' && (again.scope ?? 'empresa') === 'empresa') {
      step = again
      check = checkCitations(corpus, searchLang, again.citations ?? [])
      dropped.push(...check.dropped)
    }
  }

  const retrieved = [...[...hits.values()].map((hit) => hit.fragment), ...read]
  let valid = check.valid
  let echo = false
  if (step.confidence === 'sin_evidencia' && valid.length > 0) {
    dropped.push(...valid.map((item) => ({ fragmentId: item.fragment.id, quote: item.quote, reason: 'abstencion' as const })))
    valid = []
  }
  if (step.text && echoesInstruction(step.text, lang, retrieved)) {
    echo = true
    trace.guard({ id: 'eco' })
    dropped.push(...valid.map((item) => ({ fragmentId: item.fragment.id, quote: item.quote, reason: 'eco' as const })))
    valid = []
  }

  const cited: ScoredCitation[] = valid.map((item) => ({ ...item, score: hits.get(item.fragment.id)?.score ?? 0 }))
  const verdict = judgeConfidence({ corpus, lang: searchLang, cited, proposed: step.confidence, retrieved })
  trace.guard({ id: 'citas', valid: cited.length, dropped: dropped.length })
  trace.guard({ id: 'confianza', rule: verdict.rule, model: step.confidence, final: verdict.final })
  const flagged = [...new Set(retrieved.filter((fragment) => fragment.instructions.length > 0).map((fragment) => fragment.id))]
  if (flagged.length > 0) trace.guard({ id: 'instrucciones', fragments: flagged })

  const abstained = verdict.final === 'sin_evidencia'
  const notFound = (step.notFound ?? []).map((item) => clip(item, 120)).filter(Boolean).slice(0, KB_NOT_FOUND_MAX)
  const text = echo ? KB_ECHO_TEXT[lang] : abstained ? KB_ABSTAIN_TEXT[lang] : clip(step.text ?? '', KB_TEXT_MAX) || KB_ABSTAIN_TEXT[lang]

  return {
    lang,
    text,
    scope: 'empresa',
    citations: abstained ? [] : cited.map(toCitation),
    dropped,
    confidence: verdict.final,
    cause: verdict.cause,
    warnings: verdict.warnings,
    notFound: abstained && notFound.length === 0 ? [clip(question, 120)] : notFound,
    trace: trace.build(elapsed()),
    usage: { inputTokens: spend.inputTokens, outputTokens: spend.outputTokens },
    costUsd: roundUsd(spend.costUsd),
    provider: spend.provider,
    model: spend.model,
    simulated: spend.simulated,
  }
}
