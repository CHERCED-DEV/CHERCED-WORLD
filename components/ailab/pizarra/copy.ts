import en from '@/content/i18n/en/pizarra.json'
import es from '@/content/i18n/es/pizarra.json'
import type { PizarraAgent } from '@/lib/ailab/pizarra/model'
import type { Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'

export type PizarraCopyKey = keyof typeof es & keyof typeof en

export type PizarraText = (key: PizarraCopyKey, vars?: Record<string, string | number>) => string

const DICTIONARIES = { es, en } as const

export function pizarraText(lang: Locale): PizarraText {
  const dict = DICTIONARIES[lang]
  return (key, vars) => t(dict, key, vars)
}

export function agentName(text: PizarraText, agent: PizarraAgent): string {
  return text(`pizarra.agent.${agent}` as PizarraCopyKey)
}
