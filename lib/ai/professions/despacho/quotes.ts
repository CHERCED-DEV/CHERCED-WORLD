import { DESPACHO_INJECTION, professionPiece, type ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import type { Locale } from '@/lib/i18n/config'
import { fold, tokenize } from '@/lib/search/text'
import { QUOTE_MAX } from './schema'

export const QUOTE_MIN_WORDS = 2

export const QUOTE_MIN_CHARS = 8

const QUOTED_SPAN = /[«“"]([^«»“”"]{4,})[»”"]/gu

const GREETING = /^(Buenas tardes|Good afternoon)\.\s*/

export function pieceFields(id: ProfessionPieceId, lang: Locale): string[] {
  const piece = professionPiece(id)
  const body = piece.body?.[lang].split('\n') ?? []
  return [piece.title[lang], piece.by[lang], piece.date[lang], piece.note?.[lang], ...body].filter((field): field is string => Boolean(field && field.trim()))
}

export function foldQuote(text: string): string {
  return fold(text)
    .replace(/[^\p{L}\p{N}%]+/gu, ' ')
    .trim()
}

function quotable(quote: string): boolean {
  const folded = foldQuote(quote)
  return folded.length >= QUOTE_MIN_CHARS && folded.split(' ').length >= QUOTE_MIN_WORDS
}

export function verifyQuote(id: ProfessionPieceId, quote: string, lang: Locale): boolean {
  if (!quote || quote.length > QUOTE_MAX * 2 || !quotable(quote)) return false
  const needle = ` ${foldQuote(quote)} `
  return pieceFields(id, lang).some((field) => ` ${foldQuote(field)} `.includes(needle))
}

function instruction(line: string): boolean {
  return DESPACHO_INJECTION.instruction.some((pattern) => pattern.test(line))
}

export function quoteCandidates(id: ProfessionPieceId, lang: Locale): string[] {
  const piece = professionPiece(id)
  const note = piece.note?.[lang] ?? ''
  const spans = [...note.matchAll(QUOTED_SPAN)].map((match) => match[1]!.trim()).filter((span) => !instruction(span))
  const body = (piece.body?.[lang].split('\n') ?? [])
    .slice(1)
    .filter((line) => !instruction(line))
    .map((line) => line.replace(GREETING, '').split(/(?<=[.!?])\s+/u)[0]!.trim())
  const plain = note && spans.length === 0 && !instruction(note) ? [note] : []
  const fits = (candidate: string) => quotable(candidate) && candidate.length <= QUOTE_MAX
  const content = [...spans, ...body, ...plain].filter(fits)
  return content.length > 0 ? content : [piece.title[lang]].filter(fits)
}

export function bestQuote(id: ProfessionPieceId, lang: Locale, hint = ''): string {
  const candidates = quoteCandidates(id, lang)
  const wanted = new Set(tokenize(hint).filter((token) => token.length > 2))
  let best = candidates[0] ?? professionPiece(id).title[lang]
  let score = -1
  for (const candidate of candidates) {
    const shared = tokenize(candidate).filter((token) => wanted.has(token)).length
    if (shared > score) {
      best = candidate
      score = shared
    }
  }
  return best
}
