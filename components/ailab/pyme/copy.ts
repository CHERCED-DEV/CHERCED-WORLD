import en from '@/content/i18n/en/pyme.json'
import es from '@/content/i18n/es/pyme.json'
import { formatNumber } from '@/lib/ai/pyme/format'
import type { Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'

export type PymeCopyKey = keyof typeof es & keyof typeof en

export type PymeText = (key: PymeCopyKey, vars?: Record<string, string | number>) => string

const DICTIONARIES = { es, en } as const

export function pymeText(lang: Locale): PymeText {
  const dict = DICTIONARIES[lang]
  return (key, vars) => t(dict, key, vars)
}

export function pymeUsd(usd: number, lang: Locale): string {
  if (usd === 0) return '0'
  return formatNumber(usd, lang, usd < 0.01 ? 4 : 3)
}
