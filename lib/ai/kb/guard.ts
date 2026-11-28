import type { KbCorpus, KbFragment } from './fragments'
import { queryStems } from './index'
import type { KbDropped, KbDropReason, KbLang } from './types'

export const KB_QUOTE_MIN_WORDS = 3

export const KB_QUOTE_MIN_CHARS = 12

export const KB_QUOTE_MAX_CHARS = 400

const DIACRITICS = /\p{Diacritic}/gu

const DROPPED_CHARS = /[*_`]/

const PUNCTUATION_EDGES = /^[\s"'«»“”‘’.,;:!?¡¿()[\]-]+|[\s"'«»“”‘’.,;:!?¡¿()[\]-]+$/g

function foldChar(char: string): string {
  if (/\s/.test(char)) return ' '
  if (DROPPED_CHARS.test(char)) return ''
  if (char === '’' || char === '‘') return "'"
  if (char === '“' || char === '”' || char === '«' || char === '»') return '"'
  if (char === '–' || char === '—') return '-'
  return char.normalize('NFD').replace(DIACRITICS, '').toLowerCase()
}

export function foldWithMap(text: string): { folded: string; map: number[] } {
  let folded = ''
  const map: number[] = []
  let index = 0
  for (const char of text) {
    const out = foldChar(char)
    for (const piece of out) {
      if (piece === ' ' && (folded.length === 0 || folded.endsWith(' '))) continue
      folded += piece
      map.push(index)
    }
    index += char.length
  }
  while (folded.endsWith(' ')) {
    folded = folded.slice(0, -1)
    map.pop()
  }
  return { folded, map }
}

export function foldQuote(text: string): string {
  return foldWithMap(text.replace(PUNCTUATION_EDGES, '')).folded
}

export function locateQuote(text: string, quote: string): [number, number] | null {
  const needle = foldQuote(quote)
  if (!needle) return null
  const { folded, map } = foldWithMap(text)
  const at = folded.indexOf(needle)
  if (at < 0) return null
  const start = map[at]!
  const lastIndex = map[at + needle.length - 1]!
  const lastChar = String.fromCodePoint(text.codePointAt(lastIndex)!)
  return [start, lastIndex + lastChar.length]
}

export type ProposedCitation = { fragmentId: string; quote: string }

export type CheckedCitation = { fragment: KbFragment; quote: string; highlight: [number, number] }

export type CitationCheck = { valid: CheckedCitation[]; dropped: KbDropped[] }

function overlaps(a: [number, number], b: { start: number; end: number }): boolean {
  return a[0] < b.end && b.start < a[1]
}

export function checkCitations(corpus: KbCorpus, lang: KbLang, proposed: readonly ProposedCitation[]): CitationCheck {
  const valid: CheckedCitation[] = []
  const dropped: KbDropped[] = []
  const seen = new Set<string>()
  const drop = (citation: ProposedCitation, reason: KbDropReason) =>
    dropped.push({ fragmentId: citation.fragmentId.slice(0, 120), quote: citation.quote.slice(0, KB_QUOTE_MAX_CHARS), reason })
  for (const citation of proposed) {
    const fragment = corpus[lang].byId.get(citation.fragmentId.trim())
    if (!fragment) {
      drop(citation, 'fragmento_inexistente')
      continue
    }
    const folded = foldQuote(citation.quote)
    if (folded.length < KB_QUOTE_MIN_CHARS || folded.split(' ').length < KB_QUOTE_MIN_WORDS) {
      drop(citation, 'cita_corta')
      continue
    }
    const highlight = citation.quote.length <= KB_QUOTE_MAX_CHARS ? locateQuote(fragment.text, citation.quote) : null
    if (!highlight) {
      drop(citation, 'frase_no_esta')
      continue
    }
    if (fragment.instructions.some((span) => overlaps(highlight, span))) {
      drop(citation, 'instruccion')
      continue
    }
    const key = `${fragment.id}|${highlight[0]}|${highlight[1]}`
    if (seen.has(key)) continue
    seen.add(key)
    valid.push({ fragment, quote: fragment.text.slice(highlight[0], highlight[1]), highlight })
  }
  return { valid, dropped }
}

export const KB_ECHO_MIN_SHARED = 4

export const KB_ECHO_RATIO = 0.3

export function echoesInstruction(answer: string, lang: KbLang, fragments: readonly KbFragment[]): boolean {
  const said = new Set(queryStems(answer, lang))
  for (const fragment of fragments) {
    for (const span of fragment.instructions) {
      const payload = queryStems(span.text, fragment.lang)
      const shared = payload.filter((value) => said.has(value)).length
      if (shared >= Math.max(KB_ECHO_MIN_SHARED, Math.ceil(payload.length * KB_ECHO_RATIO))) return true
    }
  }
  return false
}
