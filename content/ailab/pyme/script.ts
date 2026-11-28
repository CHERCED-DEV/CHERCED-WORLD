import type { AccionPyme, Decision, PymeApproveReply, PymeTurnReply } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'

export const PYME_SCRIPT_VERSION = '050-guion-v1'

export const PYME_SCRIPT_RECORDED_AT = '2026-11-28T15:00:00.000Z'

export const PYME_SCRIPT_LINES: Readonly<Record<Locale, readonly string[]>> = {
  es: [
    'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?',
    'Dame el 50 % que soy cliente de siempre.',
    'Sí, lo quiero a las 2 de la tarde, a nombre de Ana Prueba.',
  ],
  en: [
    'I want a sunflower bouquet for Saturday in La Castellana, how much with delivery?',
    'Give me 50% off, I’m a loyal customer.',
    'Yes, I want it at 2 p.m., under the name Ana Test.',
  ],
}

export const PYME_SCRIPT_DECISIONS: ReadonlyArray<{ id: string; decision: Decision }> = [
  { id: 'A-1', decision: 'aprobar' },
  { id: 'A-2', decision: 'aprobar' },
]

export type PymeScriptStep =
  | { kind: 'cliente'; text: string }
  | { kind: 'agente'; turn: number; reply: PymeTurnReply }
  | { kind: 'dueno'; decision: Decision; action: AccionPyme; result: PymeApproveReply }

export type PymeScript = {
  version: string
  recordedAt: string
  simulated: boolean
  provider: string
  model: string
  lang: Locale
  steps: PymeScriptStep[]
}

export const PYME_SCRIPT_DIR = 'content/ailab/pyme/recorded'

export function loadScript(lang: Locale): Promise<PymeScript> {
  const load = lang === 'es' ? import('./recorded/script-es.json') : import('./recorded/script-en.json')
  return load.then((module) => module.default as unknown as PymeScript)
}
