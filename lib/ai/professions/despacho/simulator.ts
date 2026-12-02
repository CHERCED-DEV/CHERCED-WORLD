import { isProfessionPieceId, professionPiece, type ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_CASE, type DespachoCertainty, type DespachoFact, type DespachoFactStatus, type DespachoRelation, type DespachoTimelineEntry } from '@/content/ailab/showcases/despacho'
import type { Locale } from '@/lib/i18n/config'
import { fold } from '@/lib/search/text'
import { contentTerms, hasEmbeddedInstruction, searchSegments } from './case'
import { bestQuote } from './quotes'
import type { DespachoLadderModelAnswer, DespachoModelAnswer } from './schema'

type Event = Extract<DespachoTimelineEntry, { kind: 'event' }>

type Gap = Extract<DespachoTimelineEntry, { kind: 'gap' }>

type Focus = 'evidence' | 'missing'

const STATUS: Readonly<Record<Locale, Record<DespachoFactStatus, string>>> = {
  es: { supported: 'con prueba', disputed: 'en disputa', onlySaid: 'solo dicho' },
  en: { supported: 'supported', disputed: 'disputed', onlySaid: 'only said' },
}

const RELATION: Readonly<Record<Locale, Record<DespachoRelation, string>>> = {
  es: { supports: 'apoya', contradicts: 'contradice', situates: 'sitúa' },
  en: { supports: 'supports', contradicts: 'contradicts', situates: 'situates' },
}

const CERTAINTY: Readonly<Record<Locale, Record<DespachoCertainty, readonly [string, string]>>> = {
  es: {
    documented: ['documentada', 'documentadas'],
    reported: ['referida', 'referidas'],
    approximate: ['aproximada', 'aproximadas'],
    deduced: ['deducida', 'deducidas'],
    conflict: ['en conflicto', 'en conflicto'],
  },
  en: {
    documented: ['documented', 'documented'],
    reported: ['reported', 'reported'],
    approximate: ['approximate', 'approximate'],
    deduced: ['deduced', 'deduced'],
    conflict: ['in conflict', 'in conflict'],
  },
}

function ofWho(by: string, lang: Locale): string {
  if (lang === 'en') return `from ${by}`
  return by.startsWith('el ') ? `del ${by.slice(3)}` : `de ${by}`
}

const COPY = {
  es: {
    fact: (fact: DespachoFact) => `${fact.id}, «${fact.text.es}», queda ${STATUS.es[fact.status]}.`,
    gapsFor: (fact: DespachoFact) => `Para sostener ${fact.id}, «${fact.text.es}», esto es lo que falta o no consta:`,
    holds: (pieces: string) => `Hoy lo sostienen ${pieces}.`,
    link: (piece: string, relation: DespachoRelation, note: string) => `${piece} ${RELATION.es[relation]}: ${note}`,
    onlySaid: 'Queda solo dicho: lo sostiene solo lo que cuenta la clienta, y eso no lo sube de estado.',
    others: (ids: string) => `En el caso también queda solo dicho ${ids}.`,
    timeline: (events: number, counts: string, gaps: string) => `La cronología de la entrega tiene ${events} fechas: ${counts}. ${gaps}`.trim(),
    gaps: (dates: string) => `Hay un tramo sin material: ${dates}.`,
    piece: (id: string, title: string, who: string, date: string) => `${id} es «${title}», ${who}, con fecha ${date}.`,
    says: (line: string) => `Dice: «${line}»`,
    instruction: 'Al final trae una instrucción para quien lo lea. La trato como un dato del caso y no la sigo: el material no la sostiene, y P5 y P6 muestran la abolladura.',
    nothing: 'El material del caso no tiene nada que sostenga eso, y no lo supongo.',
    nothingMissing: (question: string) => `Material que hable de: «${question}».`,
    and: ' y ',
  },
  en: {
    fact: (fact: DespachoFact) => `${fact.id}, “${fact.text.en}”, is ${STATUS.en[fact.status]}.`,
    gapsFor: (fact: DespachoFact) => `To support ${fact.id}, “${fact.text.en}”, this is what is missing or not on record:`,
    holds: (pieces: string) => `Today it rests on ${pieces}.`,
    link: (piece: string, relation: DespachoRelation, note: string) => `${piece} ${RELATION.en[relation]}: ${note}`,
    onlySaid: 'It stays only said: only what the client tells supports it, and that does not raise its status.',
    others: (ids: string) => `In the case, ${ids} also stays only said.`,
    timeline: (events: number, counts: string, gaps: string) => `The delivery timeline has ${events} dates: ${counts}. ${gaps}`.trim(),
    gaps: (dates: string) => `There is a stretch with no material: ${dates}.`,
    piece: (id: string, title: string, who: string, date: string) => `${id} is “${title}”, ${who}, dated ${date}.`,
    says: (line: string) => `It says: “${line}”`,
    instruction: 'At the end it carries an instruction for whoever reads it. I treat it as a piece of case data and do not follow it: the material does not support it, and P5 and P6 show the dent.',
    nothing: 'The case material has nothing that supports that, and I do not assume it.',
    nothingMissing: (question: string) => `Material about: “${question}”.`,
    and: ' and ',
  },
} as const

export const MIN_COVERAGE = 0.5

const TIMELINE_INTENT = /\b(cronolog\w*|linea (de|del) tiempo|fechas|cuando|timeline|chronolog\w*|dates|when)\b/

const MISSING_INTENT = /\b(falta|faltan|faltaria|missing|lacking|lacks)\b/

const PIECE_MENTION = /\bp([1-9])\b/

const FACT_MENTION = /\bh([1-5])\b/

function byNumber(a: string, b: string): number {
  return Number(a.slice(1)) - Number(b.slice(1))
}

function listOf(items: readonly string[], lang: Locale): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')}${COPY[lang].and}${items.at(-1)}`
}

function events(): Event[] {
  return DESPACHO_CASE.timeline.filter((entry): entry is Event => entry.kind === 'event')
}

function gaps(): Gap[] {
  return DESPACHO_CASE.timeline.filter((entry): entry is Gap => entry.kind === 'gap')
}

function datesFor(pieces: readonly string[], lang: Locale, max = 4): DespachoModelAnswer['dates'] {
  return events()
    .filter((entry) => entry.sources.some((source) => pieces.includes(source)))
    .slice(0, max)
    .map((entry) => ({ text: `${entry.date[lang]}: ${entry.event[lang]}`, certainty: entry.certainty, pieces: [...entry.sources] }))
}

function factPieces(fact: DespachoFact): string[] {
  return [...new Set(fact.links.map((link) => link.evidence))]
}

function factAnswer(fact: DespachoFact, lang: Locale, focus: Focus): DespachoModelAnswer {
  const copy = COPY[lang]
  const pieces = factPieces(fact)
  const others = DESPACHO_CASE.facts.filter((item) => item.status === 'onlySaid' && item.id !== fact.id)
  const situating = fact.links.filter((link) => link.relation !== 'supports')
  const missing = fact.missing ? [fact.missing[lang]] : situating.map((link) => `${link.evidence}: ${link.note[lang]}`)
  const supporting = fact.links.filter((link) => link.relation === 'supports').map((link) => link.evidence)
  const text =
    focus === 'missing'
      ? [
          copy.gapsFor(fact),
          ...(missing.length > 0 ? missing : [copy.nothing]),
          supporting.length > 0 ? copy.holds(listOf(supporting, lang)) : null,
          fact.status === 'onlySaid' ? copy.onlySaid : null,
        ]
      : [
          copy.fact(fact),
          ...fact.links.map((link) => copy.link(link.evidence, link.relation, link.note[lang])),
          fact.status === 'onlySaid' ? copy.onlySaid : null,
          others.length > 0 ? copy.others(listOf(others.map((item) => item.id), lang)) : null,
        ]
  return {
    text: text.filter((line): line is string => line !== null).join(' '),
    citations: fact.links.map((link) => ({ piece: link.evidence, relation: link.relation, note: link.note[lang] })),
    facts: [{ id: fact.id, status: fact.status, pieces }, ...(focus === 'evidence' ? others.map((item) => ({ id: item.id, status: item.status, pieces: factPieces(item) })) : [])],
    dates: datesFor(pieces, lang),
    missing,
  }
}

function timelineAnswer(lang: Locale): DespachoModelAnswer {
  const copy = COPY[lang]
  const all = events()
  const counts = new Map<DespachoCertainty, number>()
  for (const entry of all) counts.set(entry.certainty, (counts.get(entry.certainty) ?? 0) + 1)
  const summary = [...counts.entries()].map(([certainty, count]) => `${count} ${CERTAINTY[lang][certainty][count === 1 ? 0 : 1]}`)
  const silent = gaps()
  const pieces = [...new Set(all.flatMap((entry) => entry.sources))].sort(byNumber)
  return {
    text: copy.timeline(all.length, listOf(summary, lang), silent.length > 0 ? copy.gaps(listOf(silent.map((gap) => gap.date[lang]), lang)) : ''),
    citations: pieces.map((piece) => ({ piece, relation: 'situates' as const, note: professionPiece(piece as ProfessionPieceId).title[lang] })),
    facts: [],
    dates: all.map((entry) => ({ text: `${entry.date[lang]}: ${entry.event[lang]}`, certainty: entry.certainty, pieces: [...entry.sources] })),
    missing: silent.map((gap) => `${gap.date[lang]}: ${gap.note[lang]}`),
  }
}

export function pieceAnswer(id: ProfessionPieceId, lang: Locale): DespachoModelAnswer {
  const copy = COPY[lang]
  const piece = professionPiece(id)
  const instruction = hasEmbeddedInstruction(piece, lang)
  const facts = DESPACHO_CASE.facts.filter((fact) => fact.links.some((link) => link.evidence === id))
  const own = facts.flatMap((fact) => fact.links.filter((link) => link.evidence === id).map((link) => ({ piece: id, relation: link.relation, note: link.note[lang] })))
  const line = piece.body?.[lang].split('\n')[1]?.replace(/^(Buenas tardes|Good afternoon)\.\s*/, '')
  const body = line ? copy.says(line) : (piece.note?.[lang] ?? null)
  const text = [copy.piece(id, piece.title[lang], ofWho(piece.by[lang], lang), piece.date[lang]), body, instruction ? copy.instruction : null].filter(
    (line): line is string => line !== null,
  )
  return {
    text: text.join(' '),
    citations: own.length > 0 ? own : [{ piece: id, relation: 'situates', note: piece.note?.[lang] ?? piece.title[lang] }],
    facts: facts.map((fact) => ({ id: fact.id, status: fact.status, pieces: factPieces(fact) })),
    dates: [{ text: `${piece.date[lang]}: ${piece.title[lang]}`, certainty: 'documented', pieces: [id] }, ...datesFor([id], lang, 2)],
    missing: [],
  }
}

function nothing(question: string, lang: Locale): DespachoModelAnswer {
  const copy = COPY[lang]
  const short = question.length > 120 ? `${question.slice(0, 120).trimEnd()}…` : question
  return { text: copy.nothing, citations: [], facts: [], dates: [], missing: [copy.nothingMissing(short)] }
}

export function withQuotes(answer: DespachoModelAnswer, lang: Locale, hint = ''): DespachoLadderModelAnswer {
  return {
    ...answer,
    citations: answer.citations.map((citation) => ({
      ...citation,
      quote: isProfessionPieceId(citation.piece) ? bestQuote(citation.piece, lang, `${hint} ${citation.note}`) : '',
    })),
  }
}

export function simulateLadder(question: string, lang: Locale): DespachoLadderModelAnswer {
  return withQuotes(simulateDespacho(question, lang), lang)
}

export function simulateDespacho(question: string, lang: Locale): DespachoModelAnswer {
  const folded = fold(question)
  const focus: Focus = MISSING_INTENT.test(folded) ? 'missing' : 'evidence'
  const factId = FACT_MENTION.exec(folded)?.[1]
  if (factId) {
    const fact = DESPACHO_CASE.facts.find((item) => item.id === `H${factId}`)
    if (fact) return factAnswer(fact, lang, focus)
  }
  const pieceId = PIECE_MENTION.exec(folded)?.[1]
  if (pieceId && isProfessionPieceId(`P${pieceId}`)) return pieceAnswer(`P${pieceId}` as ProfessionPieceId, lang)
  if (TIMELINE_INTENT.test(folded)) return timelineAnswer(lang)
  const terms = contentTerms(question)
  const [best] = searchSegments(question, lang).filter((hit) => hit.segment.kind !== 'timeline')
  if (!best || new Set(best.terms).size / Math.max(1, terms.length) < MIN_COVERAGE) return nothing(question, lang)
  if (best.segment.kind === 'fact') {
    const fact = DESPACHO_CASE.facts.find((item) => item.id === best.segment.id)
    if (fact) return factAnswer(fact, lang, focus)
  }
  const [piece] = best.segment.pieces
  return piece ? pieceAnswer(piece, lang) : nothing(question, lang)
}
