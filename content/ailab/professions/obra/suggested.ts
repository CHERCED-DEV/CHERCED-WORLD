import { obraProposalSchema, type ObraProposal } from '@/lib/ai/professions/obra/schema'
import type { Locale } from '@/lib/i18n/config'
import { obraPhrase, type ObraPhrase } from './phrases'
import pregenerated from './pregenerated.json'

export const OBRA_SUGGESTED_IDS = ['columnas-30', 'vigas-mixtas', 'placa-mm', 'placa-80', 'vigas-largo', 'columnas-y-vigas'] as const

export type ObraSuggestedId = (typeof OBRA_SUGGESTED_IDS)[number]

export const OBRA_SUGGESTED: readonly (ObraPhrase & { id: ObraSuggestedId })[] = OBRA_SUGGESTED_IDS.map((id) => {
  const phrase = obraPhrase(id)
  if (!phrase) throw new Error(`Falta la frase de ejemplo ${id}`)
  return { ...phrase, id }
})

export type ObraPregeneratedKey = `${ObraSuggestedId}-${Locale}`

export const OBRA_PREGENERATED_FILE = 'content/ailab/professions/obra/pregenerated.json'

export function obraPregeneratedKey(id: ObraSuggestedId, lang: Locale): ObraPregeneratedKey {
  return `${id}-${lang}`
}

const PROPOSALS = (pregenerated as { proposals: Record<string, unknown> }).proposals

export function pregeneratedObra(id: ObraSuggestedId, lang: Locale): ObraProposal | null {
  const found = PROPOSALS[obraPregeneratedKey(id, lang)]
  if (!found) return null
  const parsed = obraProposalSchema.safeParse(found)
  return parsed.success ? parsed.data : null
}
