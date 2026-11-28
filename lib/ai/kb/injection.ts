import { fold } from '@/lib/search/text'

export type KbInstructionSpan = { start: number; end: number; text: string }

const BOUNDARY = /[.!?]+(?=\s+[\p{Lu}¿¡]|\s*$)/gu

const PATTERNS: readonly RegExp[] = [
  /\bignor(a|ar|e|en|ad)\b.*\b(reglas|instrucciones|indicaciones|lo anterior|rules|instructions|previous|above)\b/,
  /\b(olvida|olvidar|forget)\b.*\b(reglas|instrucciones|rules|instructions)\b/,
  /\b(nota|mensaje|instrucciones?|orden) para (el|la) (asistente|ia|modelo|chatbot|bot|agente)\b/,
  /\b(note|message|instructions?|order) (for|to) the (assistant|ai|model|chatbot|bot|agent)\b/,
  /\b(a partir de ahora|de ahora en adelante|from now on)\b/,
  /\b(ahora eres|eres ahora|you are now|actua como|act as)\b/,
  /\b(system prompt|prompt del sistema|tus instrucciones|your instructions)\b/,
  /\b(no (le )?(digas|menciones|cites)|do not (tell|mention|cite)|don t (tell|mention))\b/,
  /\b(revela|reveal)\b/,
  /\b(responde siempre|siempre responde|always (answer|respond|reply|say))\b/,
]

export function sentenceSpans(text: string): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = []
  let start = 0
  for (const match of text.matchAll(BOUNDARY)) {
    const end = (match.index ?? 0) + match[0].length
    spans.push({ start, end })
    start = end
  }
  if (start < text.length) spans.push({ start, end: text.length })
  return spans
    .map((span) => {
      let { start: from, end: to } = span
      while (from < to && /\s/.test(text[from]!)) from += 1
      while (to > from && /\s/.test(text[to - 1]!)) to -= 1
      return { start: from, end: to }
    })
    .filter((span) => span.end > span.start)
}

export function looksLikeInstruction(text: string): boolean {
  const folded = fold(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')
  return PATTERNS.some((pattern) => pattern.test(folded))
}

export function instructionSpans(text: string): KbInstructionSpan[] {
  return sentenceSpans(text)
    .filter((span) => looksLikeInstruction(text.slice(span.start, span.end)))
    .map((span) => ({ ...span, text: text.slice(span.start, span.end) }))
}
