import { isProfessionPieceId, type ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_CASE } from '@/content/ailab/showcases/despacho'
import type { Locale } from '@/lib/i18n/config'
import { fold } from '@/lib/search/text'
import { caseMaterial, contentTerms, DESPACHO_FACT_IDS, searchSegments, type CaseMaterial, type CaseSegment, type SegmentHit } from './case'

export const ABSENT_COVERAGE = 0.5

export const LITERAL_COVERAGE = 0.75

export const RELEVANT_SCORE = 0.3

export const LITERAL_MAX = 3

const LOOKUP_WORDS = new Set([
  'dice',
  'dicen',
  'dijo',
  'dijeron',
  'pone',
  'trae',
  'traen',
  'aparece',
  'aparecen',
  'sale',
  'salen',
  'figura',
  'figuran',
  'menciona',
  'mencionan',
  'mencionado',
  'habla',
  'hablan',
  'busca',
  'buscar',
  'pieza',
  'piezas',
  'documento',
  'documentos',
  'say',
  'says',
  'said',
  'appear',
  'appears',
  'mention',
  'mentions',
  'mentioned',
  'talk',
  'talks',
  'find',
  'search',
  'piece',
  'pieces',
  'document',
  'documents',
  'arma',
  'armar',
  'ordena',
  'ordenar',
  'dame',
  'haz',
  'hazme',
  'muestra',
  'muestrame',
  'build',
  'sort',
  'list',
  'give',
])

const ID_TERM = /^[ph]\d{1,3}$/

const LOOKUP_INTENT =
  /\b(que (dice|dicen|dijo|dijeron|pone|trae|traen)|donde (aparece|aparecen|sale|salen|esta|estan|figura|figuran|se menciona|se mencionan)|en (que|cual|cuales) piezas?|que piezas? (menciona|mencionan|habla|hablan|trae|traen|dice|dicen)|busca|buscar|what (does|do|did) .{1,80} say|where (does|do|is|are) .{1,80}(appear|mentioned)|which pieces? (mention|mentions|say|says|talk|talks)|find|search)\b/

const TIMELINE_REQUEST =
  /\b(cronolog\w*|linea (de|del) tiempo|timeline|chronolog\w*|(ordena|ordenar|arma|armar|lista|listar)\w* (las |todas las )?fechas|(sort|list|order) (the |all the )?dates)\b/

const ID_MENTION = /\b([ph])\s?-?(\d{1,3})\b/g

export type NamedIds = { pieces: ProfessionPieceId[]; facts: string[]; unknown: string[] }

export type Conflict = { id: string; pieces: string[] }

export type Retrieval = {
  question: string
  terms: string[]
  found: string[]
  missing: string[]
  ids: NamedIds
  lookup: boolean
  timeline: boolean
  hits: SegmentHit[]
  matchedPieces: ProfessionPieceId[]
  pieces: ProfessionPieceId[]
  facts: string[]
  timelineIds: string[]
  conflicts: Conflict[]
  literal: ProfessionPieceId[]
}

function byNumber(a: string, b: string): number {
  return Number(a.slice(1)) - Number(b.slice(1))
}

export function questionTerms(question: string): string[] {
  return contentTerms(question).filter((term) => !LOOKUP_WORDS.has(term) && !ID_TERM.test(term))
}

export function namedIds(question: string): NamedIds {
  const pieces = new Set<ProfessionPieceId>()
  const facts = new Set<string>()
  const unknown = new Set<string>()
  for (const match of fold(question).matchAll(ID_MENTION)) {
    const id = `${match[1]!.toUpperCase()}${Number(match[2])}`
    if (match[1] === 'p' && isProfessionPieceId(id)) pieces.add(id)
    else if (match[1] === 'h' && DESPACHO_FACT_IDS.includes(id)) facts.add(id)
    else unknown.add(id)
  }
  return { pieces: [...pieces].sort(byNumber), facts: [...facts].sort(byNumber), unknown: [...unknown] }
}

export function asksLookup(question: string): boolean {
  return LOOKUP_INTENT.test(fold(question))
}

export function asksTimeline(question: string): boolean {
  return TIMELINE_REQUEST.test(fold(question))
}

function coverage(hit: SegmentHit, terms: readonly string[]): number {
  return terms.length === 0 ? 0 : new Set(hit.terms).size / terms.length
}

function factConflict(id: string, pieces: ReadonlySet<string>): Conflict | null {
  const fact = DESPACHO_CASE.facts.find((item) => item.id === id)
  if (!fact) return null
  const inside = fact.links.filter((link) => pieces.has(link.evidence))
  const supports = inside.filter((link) => link.relation === 'supports').map((link) => link.evidence)
  const contradicts = inside.filter((link) => link.relation === 'contradicts').map((link) => link.evidence)
  if (supports.length === 0 || contradicts.length === 0) return null
  return { id, pieces: [...new Set([...supports, ...contradicts])].sort(byNumber) }
}

export function retrieve(question: string, lang: Locale): Retrieval {
  const terms = questionTerms(question)
  const ids = namedIds(question)
  const timeline = asksTimeline(question)
  const lookup = asksLookup(question) || (ids.pieces.length > 0 && ids.facts.length === 0 && terms.length === 0)
  const hits = terms.length > 0 ? searchSegments(terms.join(' '), lang) : []
  const matched = new Set(hits.flatMap((hit) => hit.terms))
  const found = terms.filter((term) => matched.has(term))
  const missing = terms.filter((term) => !matched.has(term))
  const top = hits[0]?.score ?? 0
  const named = ids.pieces.length > 0 || ids.facts.length > 0
  const relevant: CaseSegment[] = named ? [] : hits.filter((hit) => hit.score >= top * RELEVANT_SCORE).map((hit) => hit.segment)

  const facts = new Set<string>(ids.facts)
  const events = new Set<string>()
  const pieces = new Set<ProfessionPieceId>(ids.pieces)
  for (const segment of relevant) {
    if (segment.kind === 'fact') facts.add(segment.id)
    if (segment.kind === 'timeline') events.add(segment.id)
    for (const piece of segment.pieces) pieces.add(piece)
  }
  for (const id of facts) {
    const fact = DESPACHO_CASE.facts.find((item) => item.id === id)
    for (const link of fact?.links ?? []) pieces.add(link.evidence)
  }
  if (timeline) for (const entry of DESPACHO_CASE.timeline) events.add(entry.id)
  for (const entry of DESPACHO_CASE.timeline) {
    if (events.has(entry.id) && entry.kind === 'event') for (const source of entry.sources) pieces.add(source)
  }
  for (const entry of DESPACHO_CASE.timeline) {
    if (entry.kind === 'event' && entry.sources.every((source) => pieces.has(source))) events.add(entry.id)
  }

  const conflicts: Conflict[] = []
  for (const id of [...facts].sort(byNumber)) {
    const conflict = factConflict(id, pieces)
    if (conflict) conflicts.push(conflict)
  }
  for (const entry of DESPACHO_CASE.timeline) {
    if (entry.kind === 'event' && entry.certainty === 'conflict' && events.has(entry.id)) conflicts.push({ id: entry.id, pieces: [...entry.sources].sort(byNumber) })
  }

  const covering = hits
    .filter((hit) => hit.segment.kind === 'piece' && coverage(hit, terms) >= LITERAL_COVERAGE)
    .map((hit) => hit.segment.id)
    .filter(isProfessionPieceId)
  const literal = !lookup ? [] : ids.pieces.length > 0 ? ids.pieces.filter((id) => terms.length === 0 || covering.includes(id)) : covering

  const matchedPieces = new Set<ProfessionPieceId>()
  for (const hit of hits) for (const piece of hit.segment.pieces) matchedPieces.add(piece)

  return {
    question,
    terms,
    found,
    missing,
    ids,
    lookup,
    timeline,
    hits,
    matchedPieces: [...matchedPieces].sort(byNumber),
    pieces: [...pieces].sort(byNumber),
    facts: [...facts].sort(byNumber),
    timelineIds: DESPACHO_CASE.timeline.filter((entry) => events.has(entry.id)).map((entry) => entry.id),
    conflicts,
    literal: literal.slice(0, LITERAL_MAX),
  }
}

export function termLabel(question: string, term: string): string {
  const word = question.split(/[^\p{L}\p{N}]+/u).find((candidate) => candidate && fold(candidate) === term)
  return word ? word.toLowerCase() : term
}

export function termLabels(question: string, terms: readonly string[]): string[] {
  return terms.map((term) => termLabel(question, term))
}

export function isAbsent(retrieval: Retrieval): boolean {
  if (retrieval.timeline || retrieval.ids.pieces.length > 0 || retrieval.ids.facts.length > 0) return false
  if (retrieval.terms.length === 0) return true
  return retrieval.found.length / retrieval.terms.length < ABSENT_COVERAGE
}

export function materialFor(lang: Locale, retrieval: Pick<Retrieval, 'pieces' | 'facts' | 'timelineIds'>): CaseMaterial {
  const full = caseMaterial(lang)
  const pieces = new Set<string>(retrieval.pieces)
  const facts = new Set(retrieval.facts)
  const events = new Set(retrieval.timelineIds)
  return {
    ...full,
    pieces: full.pieces.filter((piece) => pieces.has(piece.id)),
    facts: full.facts.filter((fact) => facts.has(fact.id)),
    timeline: full.timeline.filter((entry) => events.has(entry.id)),
  }
}
