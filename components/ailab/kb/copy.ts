import en from '@/content/i18n/en/kb.json'
import es from '@/content/i18n/es/kb.json'
import { formatUsd } from '@/lib/ai/models'
import { USD_TO_COP } from '@/lib/ai/pricing'
import type { Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'

export type KbCopyKey = keyof typeof es & keyof typeof en

export type KbText = (key: KbCopyKey, vars?: Record<string, string | number>) => string

const DICTIONARIES = { es, en } as const

const NUMBER_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

export function kbText(lang: Locale): KbText {
  const dict = DICTIONARIES[lang]
  return (key, vars) => t(dict, key, vars)
}

export function kbUsd(usd: number, lang: Locale): string {
  return usd === 0 ? '0' : formatUsd(usd, lang)
}

export function kbCop(usd: number, lang: Locale, rate: number = USD_TO_COP): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[lang], { maximumFractionDigits: usd * rate < 10 ? 1 : 0 }).format(usd * rate)
}

export function kbNumber(value: number, lang: Locale, digits = 0): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
}

export function kbDate(value: string, lang: Locale): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(NUMBER_LOCALE[lang], { dateStyle: 'long', timeZone: 'UTC' }).format(date)
}

export function kbList(items: readonly string[], lang: Locale): string {
  return new Intl.ListFormat(NUMBER_LOCALE[lang], { type: 'conjunction' }).format(items)
}
