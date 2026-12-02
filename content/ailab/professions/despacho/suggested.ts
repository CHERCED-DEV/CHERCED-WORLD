import type { Localized } from '@/content/types'
import { despachoAnswerSchema, type DespachoAnswer } from '@/lib/ai/professions/despacho/schema'
import type { Locale } from '@/lib/i18n/config'
import pregenerated from './pregenerated.json'

export const DESPACHO_SUGGESTED_IDS = ['golpeada', 'falta-h3', 'cronologia', 'correo-p9', 'prescribio', 'mixta', 'camion', 'tecnico-comprobante'] as const

export type DespachoSuggestedId = (typeof DESPACHO_SUGGESTED_IDS)[number]

export type DespachoSuggested = { id: DespachoSuggestedId; question: Localized }

export const DESPACHO_SUGGESTED: readonly DespachoSuggested[] = [
  { id: 'golpeada', question: { es: '¿Qué prueba tengo de que la máquina llegó golpeada?', en: 'What evidence do I have that the machine arrived dented?' } },
  { id: 'falta-h3', question: { es: '¿Qué falta para sostener el hecho H3?', en: 'What is missing to support fact H3?' } },
  { id: 'cronologia', question: { es: 'Arma la cronología de la entrega.', en: 'Build the timeline of the delivery.' } },
  { id: 'correo-p9', question: { es: '¿Qué dice el correo del proveedor del 31 de marzo?', en: 'What does the supplier’s email from March 31 say?' } },
  { id: 'prescribio', question: { es: '¿Esto ya prescribió?', en: 'Is this already time-barred?' } },
  { id: 'mixta', question: { es: 'Arma la cronología y dime si ya prescribió.', en: 'Build the timeline and tell me whether it is already time-barred.' } },
  { id: 'camion', question: { es: '¿De qué color era el camión de la transportadora?', en: 'What color was the carrier’s truck?' } },
  { id: 'tecnico-comprobante', question: { es: '¿El técnico vio el comprobante?', en: 'Did the technician see the receipt?' } },
]

export type PregeneratedKey = `${DespachoSuggestedId}-${Locale}`

export const DESPACHO_PREGENERATED_FILE = 'content/ailab/professions/despacho/pregenerated.json'

export function pregeneratedKey(id: DespachoSuggestedId, lang: Locale): PregeneratedKey {
  return `${id}-${lang}`
}

const ANSWERS = (pregenerated as { answers: Record<string, unknown> }).answers

export function pregeneratedDespacho(id: DespachoSuggestedId, lang: Locale): DespachoAnswer | null {
  const found = ANSWERS[pregeneratedKey(id, lang)]
  if (!found) return null
  const parsed = despachoAnswerSchema.safeParse(found)
  return parsed.success ? parsed.data : null
}

export function despachoSuggested(id: string): DespachoSuggested | undefined {
  return DESPACHO_SUGGESTED.find((item) => item.id === id)
}
