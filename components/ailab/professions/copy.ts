import en from '@/content/i18n/en/professions.json'
import es from '@/content/i18n/es/professions.json'
import { formatUsd } from '@/lib/ai/models'
import { USD_TO_COP } from '@/lib/ai/pricing'
import type { Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'

export type ProfessionsCopyKey = keyof typeof es & keyof typeof en

export type ProfessionsText = (key: ProfessionsCopyKey, vars?: Record<string, string | number>) => string

const DICTIONARIES = { es, en } as const

const NUMBER_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

export function professionsText(lang: Locale): ProfessionsText {
  const dict = DICTIONARIES[lang]
  return (key, vars) => t(dict, key, vars)
}

export function professionsUsd(usd: number, lang: Locale): string {
  return usd === 0 ? '0' : formatUsd(usd, lang)
}

export function professionsCop(usd: number, lang: Locale, rate = USD_TO_COP): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[lang], { maximumFractionDigits: 0 }).format(usd * rate)
}

export function professionsNumber(value: number, lang: Locale, digits = 0): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[lang], { maximumFractionDigits: digits }).format(value)
}

export function professionsList(items: readonly string[], lang: Locale, type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(NUMBER_LOCALE[lang], { type }).format(items)
}
