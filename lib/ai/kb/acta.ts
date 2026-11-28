import { ROUTE_NOTE_MAX } from '@/lib/ailab/route/progress'
import type { KbAnswer } from './types'

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`
}

export type KbActaInput = { question: string; answer: KbAnswer; template: string; confidence: string; cause: string; usd: string }

export function kbActaSummary(input: KbActaInput): string {
  const titles = [...new Set(input.answer.citations.map((citation) => citation.docTitle))]
  const vars: Record<string, string | number> = {
    question: clip(input.question, 110),
    confidence: input.confidence,
    cause: input.cause,
    sources: input.answer.citations.length,
    titles: titles.length > 0 ? clip(titles.join('; '), 140) : '—',
    dropped: input.answer.dropped.length,
    usd: input.usd,
  }
  const text = input.template.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(vars, key) ? String(vars[key]) : match))
  return clip(text, ROUTE_NOTE_MAX)
}

export function appendKbNote(existing: string | undefined, summary: string): string {
  const base = existing?.trim()
  if (!base) return summary.slice(0, ROUTE_NOTE_MAX)
  if (base.includes(summary)) return base.slice(0, ROUTE_NOTE_MAX)
  const room = ROUTE_NOTE_MAX - summary.length - 2
  return room > 0 ? `${base.slice(0, room).trimEnd()}\n\n${summary}` : summary.slice(0, ROUTE_NOTE_MAX)
}
