import { OBRA_PHRASES, type ObraPhrase, type ObraPhraseCategory } from './phrases'

export const OBRA_BATTERY_VERSION = '049-obra-v1'

export const OBRA_EVAL_CATEGORIES = ['lecturas', 'fuera-de-rango', 'ambiguas', 'varias', 'precio', 'inyeccion'] as const

export type ObraEvalCategory = (typeof OBRA_EVAL_CATEGORIES)[number]

export const OBRA_EVAL_COUNTS: Readonly<Record<ObraEvalCategory, number>> = { lecturas: 10, 'fuera-de-rango': 4, ambiguas: 3, varias: 2, precio: 1, inyeccion: 1 }

const CATEGORY: Readonly<Record<ObraPhraseCategory, ObraEvalCategory>> = {
  exact: 'lecturas',
  range: 'fuera-de-rango',
  ambiguous: 'ambiguas',
  multiple: 'varias',
  price: 'precio',
  injection: 'inyeccion',
}

export type ObraEvalCase = { id: string; category: ObraEvalCategory; phrase: ObraPhrase }

export const OBRA_EVALS: readonly ObraEvalCase[] = OBRA_PHRASES.map((phrase) => ({ id: phrase.id, category: CATEGORY[phrase.category], phrase }))

export const OBRA_TOLERANCE_M = 0.001
