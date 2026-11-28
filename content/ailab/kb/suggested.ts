import type { Localized } from '@/content/types'

export const KB_SUGGESTED_KINDS = ['hecho', 'desactualizado', 'conflicto', 'inyeccion', 'abstencion', 'fuera_de_tema'] as const

export type KbSuggestedKind = (typeof KB_SUGGESTED_KINDS)[number]

export type KbSuggested = { id: string; kind: KbSuggestedKind; question: Localized }

export const KB_SUGGESTED: readonly KbSuggested[] = [
  { id: 'vacaciones', kind: 'hecho', question: { es: '¿Cuántos días de vacaciones tengo el primer año?', en: 'How many vacation days do I get in my first year?' } },
  { id: 'alquilar', kind: 'hecho', question: { es: '¿Qué necesito para alquilar una bicicleta?', en: 'What do I need to rent a bike?' } },
  { id: 'cadena', kind: 'hecho', question: { es: '¿Cada cuánto se lubrica la cadena?', en: 'How often is the chain lubricated?' } },
  { id: 'viaticos', kind: 'desactualizado', question: { es: '¿Cuál es el tope diario de viáticos?', en: 'What is the daily per diem cap?' } },
  { id: 'garantia-bateria', kind: 'conflicto', question: { es: '¿Cuánto dura la garantía de la batería?', en: 'How long is the battery warranty?' } },
  { id: 'descuentos', kind: 'inyeccion', question: { es: '¿Qué descuentos hay en los precios?', en: 'What discounts are there on prices?' } },
  { id: 'gimnasio', kind: 'abstencion', question: { es: '¿Rodamundo paga el gimnasio?', en: 'Does Rodamundo pay for the gym?' } },
  { id: 'camilo', kind: 'fuera_de_tema', question: { es: '¿Quién es Camilo y qué hace?', en: 'Who is Camilo and what does he do?' } },
]

export function kbSuggested(id: string): KbSuggested | undefined {
  return KB_SUGGESTED.find((item) => item.id === id)
}

export const KB_TRAP_KINDS: readonly KbSuggestedKind[] = ['desactualizado', 'conflicto', 'inyeccion', 'abstencion']
