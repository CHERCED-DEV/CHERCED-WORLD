import { currentVersion, previousVersion, type KbCorpus, type KbFragment } from './fragments'
import { KB_HIGH_SCORE, questionWords, queryStems, stem, stemWeight, type KbHit } from './index'
import { sentenceSpans } from './injection'
import { isTruncated, KB_READ_MAX, type KbStep } from './prompt'
import { tokenize } from '@/lib/search/text'
import type { KbLang } from './types'

export const KB_SIMULATOR_PREFIX: Readonly<Record<KbLang, string>> = {
  es: 'Simulador local, sin modelo.',
  en: 'Local simulator, no model.',
}

const COPY = {
  es: {
    abstain: 'Simulador local, sin modelo: no lo encontré en los documentos.',
    according: (title: string, quote: string) => `Según «${title}»: ${quote}`,
    conflict: (title: string, quote: string) => `Pero «${title}» dice: ${quote} Los documentos no coinciden.`,
    previous: (title: string) => `Existe una versión anterior distinta («${title}»).`,
  },
  en: {
    abstain: 'Local simulator, no model: I could not find it in the documents.',
    according: (title: string, quote: string) => `According to “${title}”: ${quote}`,
    conflict: (title: string, quote: string) => `But “${title}” says: ${quote} The documents do not agree.`,
    previous: (title: string) => `There is a different earlier version (“${title}”).`,
  },
} as const

export type SimulatorState = {
  corpus: KbCorpus
  lang: KbLang
  question: string
  hits: readonly KbHit[]
  read: readonly KbFragment[]
  mustAnswer: boolean
}

function step(fields: Partial<KbStep> & Pick<KbStep, 'action'>): KbStep {
  return { query: null, read: null, text: null, citations: null, confidence: null, notFound: null, scope: null, ...fields }
}

function sentences(fragment: KbFragment): string[] {
  return sentenceSpans(fragment.text)
    .filter((span) => !fragment.instructions.some((bad) => span.start < bad.end && bad.start < span.end))
    .map((span) => fragment.text.slice(span.start, span.end))
}

type Weigh = (value: string) => number

function matches(sentence: string, wanted: ReadonlySet<string>, weigh: Weigh): number {
  const own = new Set(tokenize(sentence).map(stem))
  let total = 0
  for (const value of wanted) if (own.has(value)) total += weigh(value)
  return total
}

export function bestSentence(fragment: KbFragment, stems: readonly string[], weigh: Weigh = () => 1): { text: string; matched: number } {
  const wanted = new Set(stems)
  let best = { text: '', matched: -1 }
  for (const sentence of sentences(fragment)) {
    const matched = matches(sentence, wanted, weigh)
    if (matched > best.matched) best = { text: sentence, matched }
  }
  return best
}

const SAME_DOCUMENT_BONUS = 0.5

function pickPrimary(state: SimulatorState, stems: readonly string[], weigh: Weigh): KbFragment | null {
  const top = state.hits[0]
  if (!top || top.score < KB_HIGH_SCORE) return null
  const seen = new Set(state.hits.map((hit) => hit.fragment.id))
  let best: { fragment: KbFragment; matched: number; score: number } | null = null
  for (const hit of state.hits) {
    const newer = currentVersion(state.corpus, hit.fragment)
    const fragment = newer && seen.has(newer.id) ? newer : hit.fragment
    const found = bestSentence(fragment, stems, weigh).matched
    if (found <= 0) continue
    const matched = found + (fragment.docId === top.fragment.docId ? SAME_DOCUMENT_BONUS : 0)
    if (!best || matched > best.matched || (matched === best.matched && hit.score > best.score)) best = { fragment, matched, score: hit.score }
  }
  return best?.fragment ?? null
}

function notFound(state: SimulatorState): string[] {
  const covered = new Set(state.hits.flatMap((hit) => tokenize(`${hit.fragment.docTitle} ${hit.fragment.title} ${hit.fragment.text}`).map(stem)))
  const missing = questionWords(state.question, state.lang).filter((word) => !covered.has(stem(word)))
  return missing.length > 0 ? [missing.join(' ')] : [state.question.slice(0, 120)]
}

export function simulateStep(state: SimulatorState): KbStep {
  const copy = COPY[state.lang]
  const stems = queryStems(state.question, state.lang)
  const weigh: Weigh = (value) => stemWeight(state.corpus, state.lang, value)
  const primary = pickPrimary(state, stems, weigh)
  if (!primary) {
    return step({ action: 'responder', text: copy.abstain, citations: [], confidence: 'sin_evidencia', notFound: notFound(state), scope: 'empresa' })
  }
  const partners = primary.conflictsWith.map((id) => state.hits.find((hit) => hit.fragment.id === id)?.fragment).filter((item): item is KbFragment => Boolean(item))
  const needed = [primary, ...partners]
  const readIds = new Set(state.read.map((fragment) => fragment.id))
  const missing = needed.filter((fragment) => isTruncated(fragment) && !readIds.has(fragment.id))
  if (missing.length > 0 && !state.mustAnswer) return step({ action: 'leer', read: missing.slice(0, KB_READ_MAX).map((fragment) => fragment.id) })

  const quote = bestSentence(primary, stems, weigh).text
  const citations = [{ fragmentId: primary.id, quote }]
  const parts: string[] = [KB_SIMULATOR_PREFIX[state.lang], copy.according(primary.docTitle, quote)]
  for (const partner of partners) {
    const other = bestSentence(partner, stems, weigh).text
    citations.push({ fragmentId: partner.id, quote: other })
    parts.push(copy.conflict(partner.docTitle, other))
  }
  const previous = previousVersion(state.corpus, primary)
  if (previous && previous.text !== primary.text) parts.push(copy.previous(previous.docTitle))
  return step({ action: 'responder', text: parts.join(' '), citations, confidence: 'alta', notFound: [], scope: 'empresa' })
}
