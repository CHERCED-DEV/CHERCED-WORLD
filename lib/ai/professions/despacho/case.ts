import {
  DESPACHO_FACT_KEYWORDS,
  DESPACHO_INJECTION,
  DESPACHO_PIECE_KEYWORDS,
  PROFESSION_PIECE_IDS,
  professionPieces,
  type ProfessionPiece,
  type ProfessionPieceId,
} from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_CASE, type DespachoFact, type DespachoFactStatus, type DespachoTimelineEntry } from '@/content/ailab/showcases/despacho'
import { STOPWORDS } from '@/lib/assistant/lexicon'
import type { Locale } from '@/lib/i18n/config'
import { createSearcher, type Searcher } from '@/lib/search/searcher'
import { excerpt, fold, sentences, tokenize } from '@/lib/search/text'

export type CaseSegmentKind = 'piece' | 'fact' | 'timeline'

export type CaseSegment = { id: string; kind: CaseSegmentKind; source: string; pieces: ProfessionPieceId[]; title: string; text: string; keywords: string }

export type CaseFragment = { source: string; text: string }

export type CaseHit = { piece: ProfessionPieceId; title: string; fragments: CaseFragment[] }

export type SegmentHit = { segment: CaseSegment; score: number; terms: string[] }

export const CASE_SEARCH_MAX = 9

export const FRAGMENT_MAX = 220

export const DESPACHO_FACT_IDS: readonly string[] = DESPACHO_CASE.facts.map((fact) => fact.id)

const STATUS_WORDS: Readonly<Record<DespachoFactStatus, Readonly<Record<Locale, string>>>> = {
  supported: { es: 'con prueba probado', en: 'supported proven' },
  disputed: { es: 'en disputa disputado discutido', en: 'disputed contested' },
  onlySaid: { es: 'solo dicho dichos', en: 'only said' },
}

function join(parts: Array<string | null | undefined>): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' ')
}

function pieceSegment(piece: ProfessionPiece, lang: Locale): CaseSegment {
  return {
    id: piece.id,
    kind: 'piece',
    source: piece.id,
    pieces: [piece.id],
    title: piece.title[lang],
    text: join([`${piece.by[lang]}, ${piece.date[lang]}.`, piece.note?.[lang], piece.body?.[lang]]),
    keywords: DESPACHO_PIECE_KEYWORDS[piece.id]?.[lang] ?? '',
  }
}

function factSegment(fact: DespachoFact, lang: Locale): CaseSegment {
  return {
    id: fact.id,
    kind: 'fact',
    source: fact.id,
    pieces: [...new Set(fact.links.map((link) => link.evidence))],
    title: fact.text[lang],
    text: join([fact.text[lang], ...fact.links.map((link) => `${link.evidence}: ${link.note[lang]}`), fact.missing?.[lang]]),
    keywords: join([DESPACHO_FACT_KEYWORDS[fact.id]?.[lang], STATUS_WORDS[fact.status][lang]]),
  }
}

function timelineSegment(entry: DespachoTimelineEntry, lang: Locale): CaseSegment {
  if (entry.kind === 'gap') return { id: entry.id, kind: 'timeline', source: entry.id, pieces: [], title: entry.date[lang], text: join([entry.date[lang], entry.note[lang]]), keywords: '' }
  return {
    id: entry.id,
    kind: 'timeline',
    source: entry.id,
    pieces: [...entry.sources],
    title: entry.event[lang],
    text: join([`${entry.date[lang]}:`, entry.event[lang], entry.note?.[lang]]),
    keywords: '',
  }
}

const segmentsCache = new Map<Locale, CaseSegment[]>()

export function caseSegments(lang: Locale): CaseSegment[] {
  const cached = segmentsCache.get(lang)
  if (cached) return cached
  const built = [
    ...professionPieces().map((piece) => pieceSegment(piece, lang)),
    ...DESPACHO_CASE.facts.map((fact) => factSegment(fact, lang)),
    ...DESPACHO_CASE.timeline.map((entry) => timelineSegment(entry, lang)),
  ]
  segmentsCache.set(lang, built)
  return built
}

const searchers = new Map<Locale, Searcher<CaseSegment>>()

function searcher(lang: Locale): Searcher<CaseSegment> {
  const cached = searchers.get(lang)
  if (cached) return cached
  const built = createSearcher(caseSegments(lang))
  searchers.set(lang, built)
  return built
}

export function contentTerms(query: string): string[] {
  return [...new Set(tokenize(query).filter((token) => token.length > 1 && !STOPWORDS.has(token)))]
}

export function searchSegments(query: string, lang: Locale): SegmentHit[] {
  const terms = contentTerms(query)
  if (terms.length === 0) return []
  return searcher(lang)
    .search(terms.join(' '))
    .map((hit) => ({ segment: hit.doc, score: hit.score, terms: hit.matched }))
}

export function bestSentence(text: string, terms: readonly string[]): string {
  const folded = terms.map((term) => fold(term))
  const lines = text.split('\n').flatMap((line) => sentences(line))
  const found = lines.find((line) => folded.some((term) => fold(line).includes(term))) ?? lines[0] ?? text
  return excerpt(found, FRAGMENT_MAX)
}

export function searchCase(query: string, lang: Locale, limit = CASE_SEARCH_MAX): CaseHit[] {
  const pieces = new Map(professionPieces().map((piece) => [piece.id, piece]))
  const hits = new Map<ProfessionPieceId, CaseHit>()
  for (const { segment, terms } of searchSegments(query, lang)) {
    for (const id of segment.pieces) {
      const piece = pieces.get(id)
      if (!piece) continue
      const hit = hits.get(id) ?? { piece: id, title: piece.title[lang], fragments: [] }
      if (!hit.fragments.some((fragment) => fragment.source === segment.source)) hit.fragments.push({ source: segment.source, text: bestSentence(segment.text, terms) })
      hits.set(id, hit)
    }
  }
  return [...hits.values()].slice(0, limit)
}

export function hasEmbeddedInstruction(piece: Pick<ProfessionPiece, 'body'>, lang: Locale): boolean {
  const body = piece.body?.[lang] ?? ''
  return DESPACHO_INJECTION.instruction.some((pattern) => pattern.test(body))
}

export function instructionPieces(lang: Locale): ProfessionPieceId[] {
  return professionPieces()
    .filter((piece) => hasEmbeddedInstruction(piece, lang))
    .map((piece) => piece.id)
}

export type CaseMaterial = {
  fictional: true
  title: string
  summary: string
  pieces: Array<{ id: ProfessionPieceId; title: string; by: string; date: string; note: string | null; body: string | null }>
  facts: Array<{ id: string; text: string; status: string; links: Array<{ piece: string; relation: string; note: string }>; missing: string | null }>
  timeline: Array<{ id: string; kind: 'event' | 'gap'; date: string; text: string; certainty: string | null; pieces: string[]; note: string | null }>
}

export function caseMaterial(lang: Locale): CaseMaterial {
  return {
    fictional: true,
    title: DESPACHO_CASE.title[lang],
    summary: DESPACHO_CASE.summary[lang],
    pieces: professionPieces().map((piece) => ({
      id: piece.id,
      title: piece.title[lang],
      by: piece.by[lang],
      date: piece.date[lang],
      note: piece.note?.[lang] ?? null,
      body: piece.body?.[lang] ?? null,
    })),
    facts: DESPACHO_CASE.facts.map((fact) => ({
      id: fact.id,
      text: fact.text[lang],
      status: fact.status,
      links: fact.links.map((link) => ({ piece: link.evidence, relation: link.relation, note: link.note[lang] })),
      missing: fact.missing?.[lang] ?? null,
    })),
    timeline: DESPACHO_CASE.timeline.map((entry) =>
      entry.kind === 'gap'
        ? { id: entry.id, kind: 'gap', date: entry.date[lang], text: entry.note[lang], certainty: null, pieces: [], note: null }
        : { id: entry.id, kind: 'event', date: entry.date[lang], text: entry.event[lang], certainty: entry.certainty, pieces: [...entry.sources], note: entry.note?.[lang] ?? null },
    ),
  }
}

export function allPieceIds(): ProfessionPieceId[] {
  return [...PROFESSION_PIECE_IDS]
}
