import { isProfessionPieceId, type ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_CASE, type DespachoFact } from '@/content/ailab/showcases/despacho'
import type { Locale } from '@/lib/i18n/config'
import type { GuardedAnswer } from './guard'
import { bestQuote, verifyQuote } from './quotes'
import type { Retrieval } from './retrieve'
import { LIST_MAX, NOTE_MAX, type DespachoAnswerFact } from './schema'

export type CompletionInput = Pick<Retrieval, 'terms' | 'facts' | 'conflicts' | 'timeline' | 'timelineIds'>

export type Completion = { answer: GuardedAnswer; completed: string[] }

const FACTS = new Map(DESPACHO_CASE.facts.map((fact) => [fact.id, fact]))

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean
}

function factPieces(fact: DespachoFact): ProfessionPieceId[] {
  return [...new Set(fact.links.map((link) => link.evidence))].filter(isProfessionPieceId)
}

function curated(fact: DespachoFact): DespachoAnswerFact {
  return { id: fact.id, status: fact.status, pieces: factPieces(fact), downgraded: false }
}

function completeFacts(facts: readonly DespachoAnswerFact[], wanted: readonly string[], completed: string[]): DespachoAnswerFact[] {
  const out: DespachoAnswerFact[] = []
  for (const fact of facts) {
    const truth = FACTS.get(fact.id)
    if (!truth) {
      out.push(fact)
      continue
    }
    const fixed = curated(truth)
    if (fact.status !== fixed.status || fact.downgraded || fact.pieces.length === 0) completed.push(fact.id)
    out.push(fact.pieces.length > 0 ? { ...fixed, pieces: fact.pieces } : fixed)
  }
  for (const id of wanted) {
    const truth = FACTS.get(id)
    if (!truth || out.some((fact) => fact.id === id)) continue
    out.push(curated(truth))
    completed.push(id)
  }
  return out
}

function completeConflicts(answer: GuardedAnswer, input: CompletionInput, lang: Locale, completed: string[]): GuardedAnswer['citations'] {
  const citations = [...answer.citations]
  for (const conflict of input.conflicts) {
    const fact = FACTS.get(conflict.id)
    if (!fact) continue
    for (const link of fact.links) {
      if (link.relation === 'situates' || !isProfessionPieceId(link.evidence)) continue
      if (citations.some((citation) => citation.piece === link.evidence && citation.relation === link.relation)) continue
      const quote = bestQuote(link.evidence, lang, `${input.terms.join(' ')} ${link.note[lang]}`)
      if (!quote || !verifyQuote(link.evidence, quote, lang)) continue
      citations.push({ piece: link.evidence, relation: link.relation, note: clip(link.note[lang], NOTE_MAX), quote })
      completed.push(link.evidence)
    }
  }
  return citations
}

function completeTimeline(answer: GuardedAnswer, input: CompletionInput, lang: Locale, completed: string[]): Pick<GuardedAnswer, 'dates' | 'citations' | 'missing'> {
  if (!input.timeline || answer.dates.length > 0) return answer
  const entries = DESPACHO_CASE.timeline.filter((entry) => input.timelineIds.includes(entry.id))
  const dates: GuardedAnswer['dates'] = []
  const missing = [...answer.missing]
  const citations = [...answer.citations]
  for (const entry of entries) {
    if (entry.kind === 'gap') {
      const note = clip(`${entry.date[lang]}: ${entry.note[lang]}`, NOTE_MAX)
      if (!missing.includes(note)) missing.push(note)
      continue
    }
    const pieces = entry.sources.filter(isProfessionPieceId)
    dates.push({ text: clip(`${entry.date[lang]}: ${entry.event[lang]}`, NOTE_MAX), certainty: entry.certainty, pieces })
    completed.push(entry.id)
    if (answer.citations.length > 0) continue
    for (const piece of pieces) {
      if (citations.some((citation) => citation.piece === piece)) continue
      const quote = bestQuote(piece, lang, `${entry.event[lang]} ${input.terms.join(' ')}`)
      if (quote && verifyQuote(piece, quote, lang)) citations.push({ piece, relation: 'situates', note: clip(entry.event[lang], NOTE_MAX), quote })
    }
  }
  return { dates, citations, missing }
}

export function completeFromMaterial(answer: GuardedAnswer, input: CompletionInput, lang: Locale): Completion {
  const completed: string[] = []
  const facts = completeFacts(answer.facts, input.facts, completed)
  const withConflicts = { ...answer, facts, citations: completeConflicts(answer, input, lang, completed) }
  const timeline = completeTimeline(withConflicts, input, lang, completed)
  return {
    answer: {
      ...withConflicts,
      citations: timeline.citations.slice(0, LIST_MAX),
      facts: facts.slice(0, LIST_MAX),
      dates: timeline.dates.slice(0, LIST_MAX),
      missing: [...new Set(timeline.missing)].slice(0, LIST_MAX),
    },
    completed: [...new Set(completed)],
  }
}
