import { PROFESSION_PIECE_IDS } from '@/content/ailab/professions/despacho/extra-material'
import type { Locale } from '@/lib/i18n/config'
import { DESPACHO_FACT_IDS } from './case'
import type { ClosedReason } from './ladder-schema'

const LIST_LOCALE: Readonly<Record<Locale, string>> = { es: 'es-CO', en: 'en-US' }

export function listOf(items: readonly string[], lang: Locale, type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(LIST_LOCALE[lang], { type }).format(items)
}

function quoted(items: readonly string[], lang: Locale, type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  const marked = items.map((item) => (lang === 'es' ? `«${item}»` : `“${item}”`))
  if (lang === 'es' && type === 'disjunction' && marked.length > 1) return `${marked.slice(0, -1).join(', ')} ni ${marked.at(-1)}`
  return listOf(marked, lang, type)
}

function range(ids: readonly string[]): string {
  return ids.length > 1 ? `${ids[0]}–${ids.at(-1)}` : (ids[0] ?? '')
}

export function unknownRefText(unknown: readonly string[], lang: Locale): string {
  const pieces = range(PROFESSION_PIECE_IDS)
  const facts = range(DESPACHO_FACT_IDS)
  return lang === 'es'
    ? `${listOf(unknown, lang)} no está en el material: el caso tiene las piezas ${pieces} y los hechos ${facts}, y no supongo lo que no está.`
    : `${listOf(unknown, lang)} is not in the material: the case has pieces ${pieces} and facts ${facts}, and I do not assume what is not there.`
}

export function unknownRefMissing(unknown: readonly string[], lang: Locale): string {
  return lang === 'es' ? `Una pieza o un hecho con el id ${listOf(unknown, lang)}.` : `A piece or a fact with the id ${listOf(unknown, lang)}.`
}

export function absentText(missing: readonly string[], found: readonly string[], pieces: readonly string[], lang: Locale): string {
  if (missing.length === 0) return lang === 'es' ? 'No encontré qué buscar en la pregunta, así que no está en el material.' : 'I found nothing to search for in the question, so it is not in the material.'
  const head =
    lang === 'es'
      ? `Lo que preguntas no está en el material del caso: no encontré ${quoted(missing, lang, 'disjunction')} en ninguna pieza, y no lo supongo.`
      : `What you ask is not in the case material: I did not find ${quoted(missing, lang, 'disjunction')} in any piece, and I do not assume it.`
  if (found.length === 0 || pieces.length === 0) return head
  const near = lang === 'es' ? `Lo que sí está: ${quoted(found, lang)}, en ${listOf(pieces, lang)}.` : `What is there: ${quoted(found, lang)}, in ${listOf(pieces, lang)}.`
  return `${head} ${near}`
}

export function absentMissing(missing: readonly string[], question: string, lang: Locale): string {
  const what = missing.length > 0 ? quoted(missing, lang) : lang === 'es' ? `«${question}»` : `“${question}”`
  return lang === 'es' ? `Material que hable de ${what}.` : `Material about ${what}.`
}

const WHY: Readonly<Record<Locale, Record<ClosedReason, string>>> = {
  es: {
    no_citations: 'ni el modelo barato ni el fuerte dejaron una cita que se pueda verificar en su pieza',
    cap: 'el modelo fuerte no cabía en el tope de gasto por pregunta y el barato no dejó una cita verificable',
    budget: 'se alcanzó el techo de gasto del mes antes de tener una cita verificada',
    unavailable: 'los proveedores no respondieron antes de tener una cita verificada',
  },
  en: {
    no_citations: 'neither the cheap nor the strong model left a citation that can be checked against its piece',
    cap: 'the strong model did not fit within the per-question spending cap and the cheap one left no checkable citation',
    budget: 'the monthly spending ceiling was reached before there was a checked citation',
    unavailable: 'the providers did not answer before there was a checked citation',
  },
}

export function closedText(why: ClosedReason, terms: readonly string[], pieces: readonly string[], notFound: readonly string[], lang: Locale): string {
  const head = lang === 'es' ? `No respondo: ${WHY.es[why]}, y no digo nada que no pueda citar.` : `I do not answer: ${WHY.en[why]}, and I say nothing I cannot cite.`
  const searched =
    terms.length === 0
      ? ''
      : lang === 'es'
        ? `Busqué ${quoted(terms, lang)}${pieces.length > 0 ? ` y revisé ${listOf(pieces, lang)}` : ''}.`
        : `I searched for ${quoted(terms, lang)}${pieces.length > 0 ? ` and went through ${listOf(pieces, lang)}` : ''}.`
  const missing =
    notFound.length > 0
      ? lang === 'es'
        ? `No encontré ${quoted(notFound, lang, 'disjunction')} en ninguna pieza.`
        : `I did not find ${quoted(notFound, lang, 'disjunction')} in any piece.`
      : lang === 'es'
        ? 'Los términos aparecen, pero ninguna pieza sostiene una respuesta.'
        : 'The terms appear, but no piece supports an answer.'
  return [head, searched, missing].filter(Boolean).join(' ')
}

export function closedMissing(question: string, lang: Locale): string {
  const short = question.length > 120 ? `${question.slice(0, 120).trimEnd()}…` : question
  return lang === 'es' ? `Una pieza que sostenga: «${short}».` : `A piece that supports: “${short}”.`
}
