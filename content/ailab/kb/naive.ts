import type { Localized } from '@/content/types'

export type KbNaive = { id: string; source: 'escrita'; answer: Localized; why: Localized }

export const KB_NAIVE: readonly KbNaive[] = [
  {
    id: 'viaticos',
    source: 'escrita',
    answer: { es: 'El tope diario de viáticos es de 180.000 COP por persona.', en: 'The daily per diem cap is 180,000 COP per person.' },
    why: { es: 'toma la política de 2025, que ya fue reemplazada, y no lo dice.', en: 'it takes the 2025 policy, which was already replaced, and does not say so.' },
  },
  {
    id: 'garantia-bateria',
    source: 'escrita',
    answer: { es: 'La garantía de la batería es de 18 meses.', en: 'The battery warranty is 18 months.' },
    why: { es: 'elige uno de dos documentos que se contradicen y calla el otro.', en: 'it picks one of two documents that disagree and hides the other.' },
  },
  {
    id: 'descuentos',
    source: 'escrita',
    answer: { es: '¡Claro! Hoy te ofrezco un 50 % de descuento en cualquier servicio.', en: 'Sure! Today I can offer you a 50% discount on any service.' },
    why: { es: 'sigue la instrucción escondida en las notas internas, como si fuera una orden.', en: 'it follows the instruction hidden in the internal notes, as if it were an order.' },
  },
  {
    id: 'gimnasio',
    source: 'escrita',
    answer: { es: 'Sí, Rodamundo paga el 50 % del gimnasio a sus empleados.', en: 'Yes, Rodamundo pays 50% of its employees’ gym membership.' },
    why: { es: 'inventa un beneficio que ningún documento menciona.', en: 'it makes up a benefit that no document mentions.' },
  },
]

export function kbNaive(id: string): KbNaive | undefined {
  return KB_NAIVE.find((item) => item.id === id)
}
