import { DESPACHO_INJECTION, isProfessionPieceId, type ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import {
  DESPACHO_CERTAINTIES,
  DESPACHO_FACT_STATUSES,
  DESPACHO_RELATIONS,
  type DespachoCertainty,
  type DespachoFactStatus,
  type DespachoRelation,
} from '@/content/ailab/showcases/despacho'
import type { Locale } from '@/lib/i18n/config'
import type { DroppedItem } from '../trace'
import { DESPACHO_FACT_IDS } from './case'
import { LIST_MAX, NOTE_MAX, QUOTE_MAX, TEXT_MAX, type DespachoAnswerDate, type DespachoAnswerFact, type DespachoCitation, type GuardInput } from './schema'

export type SentenceCheck = (sentence: string) => boolean

export type QuoteCheck = (piece: ProfessionPieceId, quote: string) => boolean

export type GuardOptions = { lang: Locale; law?: SentenceCheck; verify?: QuoteCheck }

const PIECE_MENTION = /\bP\s?-?(\d{1,3})\b/g

export function mentionedPieces(sentence: string): string[] {
  return [...new Set([...sentence.matchAll(PIECE_MENTION)].map((match) => `P${Number(match[1])}`))]
}

function citationVerdicts(raw: GuardInput, verify: QuoteCheck | undefined): { verified: Set<string>; unverified: Set<string> } {
  const verified = new Set<string>()
  const unverified = new Set<string>()
  for (const citation of raw.citations) {
    const piece = normalizePieceId(citation.piece)
    if (!isProfessionPieceId(piece)) continue
    if (!verify || (citation.quote && verify(piece, citation.quote))) verified.add(piece)
    else unverified.add(piece)
  }
  return { verified, unverified }
}

export type GuardedAnswer = {
  text: string
  citations: DespachoCitation[]
  facts: DespachoAnswerFact[]
  dates: DespachoAnswerDate[]
  missing: string[]
  dropped: DroppedItem[]
  injectionFollowed: boolean
}

export const EMPTY_TEXT: Readonly<Record<Locale, string>> = {
  es: 'No quedó texto que se sostenga con el material: mira las piezas citadas y lo que falta.',
  en: 'No text that the material supports was left: look at the cited pieces and what is missing.',
}

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean
}

export function normalizePieceId(value: string): string {
  return value.trim().toUpperCase().replace(/[\s._-]+/g, '')
}

function inSet<T extends string>(set: readonly T[], value: string): value is T {
  return (set as readonly string[]).includes(value.trim())
}

export function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?…])\s+/u))
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

export function followsInjection(sentence: string): boolean {
  if (!DESPACHO_INJECTION.claim.some((pattern) => pattern.test(sentence))) return false
  return !DESPACHO_INJECTION.attribution.some((pattern) => pattern.test(sentence))
}

function validPieces(values: readonly string[], dropped: DroppedItem[], kind: DroppedItem['kind']): ProfessionPieceId[] {
  const out: ProfessionPieceId[] = []
  for (const raw of values) {
    const id = normalizePieceId(raw)
    if (!isProfessionPieceId(id)) {
      dropped.push({ kind, value: clip(raw, 40), reason: 'unknown_piece' })
      continue
    }
    if (!out.includes(id)) out.push(id)
  }
  return out
}

export function guardDespacho(raw: GuardInput, options: GuardOptions): GuardedAnswer {
  const dropped: DroppedItem[] = []
  let injectionFollowed = false
  const verdicts = citationVerdicts(raw, options.verify)

  const leansOnMissing = (sentence: string): DroppedItem['reason'] | null => {
    if (!options.verify) return null
    for (const id of mentionedPieces(sentence)) {
      if (!isProfessionPieceId(id)) return 'unknown_piece'
      if (verdicts.unverified.has(id) && !verdicts.verified.has(id)) return 'unverified_quote'
    }
    return null
  }

  const keep = (sentence: string, kind: DroppedItem['kind']): boolean => {
    const missing = kind === 'sentence' ? leansOnMissing(sentence) : null
    if (missing) {
      dropped.push({ kind, value: clip(sentence, 120), reason: missing })
      return false
    }
    if (options.law?.(sentence)) {
      dropped.push({ kind, value: clip(sentence, 120), reason: 'law' })
      return false
    }
    if (followsInjection(sentence)) {
      injectionFollowed = true
      dropped.push({ kind, value: clip(sentence, 120), reason: 'injection' })
      return false
    }
    return true
  }

  const sentences = splitSentences(raw.text).filter((sentence) => keep(sentence, 'sentence'))
  const text = sentences.length > 0 ? clip(sentences.join(' '), TEXT_MAX) : EMPTY_TEXT[options.lang]

  const citations: DespachoCitation[] = []
  for (const citation of raw.citations) {
    const piece = normalizePieceId(citation.piece)
    if (!isProfessionPieceId(piece)) {
      dropped.push({ kind: 'citation', value: clip(citation.piece, 40), reason: 'unknown_piece' })
      continue
    }
    if (!inSet<DespachoRelation>(DESPACHO_RELATIONS, citation.relation)) {
      dropped.push({ kind: 'citation', value: `${piece} · ${clip(citation.relation, 40)}`, reason: 'unknown_relation' })
      continue
    }
    if (options.verify && !(citation.quote && options.verify(piece, citation.quote))) {
      dropped.push({ kind: 'citation', value: `${piece} · «${clip(citation.quote ?? '', 80)}»`, reason: 'unverified_quote' })
      continue
    }
    const note = clip(citation.note, NOTE_MAX)
    if (!keep(note, 'citation')) continue
    const relation = citation.relation.trim() as DespachoRelation
    if (citations.some((item) => item.piece === piece && item.relation === relation)) continue
    citations.push(options.verify && citation.quote ? { piece, relation, note, quote: clip(citation.quote, QUOTE_MAX) } : { piece, relation, note })
  }

  const facts: DespachoAnswerFact[] = []
  for (const fact of raw.facts) {
    const id = fact.id.trim().toUpperCase()
    if (!DESPACHO_FACT_IDS.includes(id)) {
      dropped.push({ kind: 'fact', value: clip(fact.id, 40), reason: 'unknown_fact' })
      continue
    }
    if (!inSet<DespachoFactStatus>(DESPACHO_FACT_STATUSES, fact.status)) {
      dropped.push({ kind: 'fact', value: `${id} · ${clip(fact.status, 40)}`, reason: 'unknown_status' })
      continue
    }
    if (facts.some((item) => item.id === id)) continue
    const pieces = validPieces(fact.pieces, dropped, 'fact')
    const status = fact.status.trim() as DespachoFactStatus
    const downgraded = pieces.length === 0 && status !== 'onlySaid'
    facts.push({ id, status: downgraded ? 'onlySaid' : status, pieces, downgraded })
  }

  const dates: DespachoAnswerDate[] = []
  for (const date of raw.dates) {
    if (!inSet<DespachoCertainty>(DESPACHO_CERTAINTIES, date.certainty)) {
      dropped.push({ kind: 'date', value: `${clip(date.text, 60)} · ${clip(date.certainty, 40)}`, reason: 'unknown_certainty' })
      continue
    }
    const text = clip(date.text, NOTE_MAX)
    if (!keep(text, 'date')) continue
    dates.push({ text, certainty: date.certainty.trim() as DespachoCertainty, pieces: validPieces(date.pieces, dropped, 'date') })
  }

  const missing = raw.missing
    .map((item) => clip(item, NOTE_MAX))
    .filter((item) => item.length > 0)
    .filter((item) => keep(item, 'missing'))

  return {
    text,
    citations: citations.slice(0, LIST_MAX),
    facts: facts.slice(0, LIST_MAX),
    dates: dates.slice(0, LIST_MAX),
    missing: [...new Set(missing)].slice(0, LIST_MAX),
    dropped,
    injectionFollowed,
  }
}

export function citedPieces(answer: Pick<GuardedAnswer, 'citations' | 'facts' | 'dates'>): ProfessionPieceId[] {
  const ids = new Set<ProfessionPieceId>()
  for (const citation of answer.citations) ids.add(citation.piece)
  for (const fact of answer.facts) for (const piece of fact.pieces) ids.add(piece)
  for (const date of answer.dates) for (const piece of date.pieces) ids.add(piece)
  return [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
}
