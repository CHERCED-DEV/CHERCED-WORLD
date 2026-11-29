import { pymeSlot } from '@/content/ailab/pyme/business'
import type { Locale } from '@/lib/i18n/config'

const NUMBER_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

export function formatCop(value: number, lang: Locale): string {
  const digits = new Intl.NumberFormat(NUMBER_LOCALE[lang], { maximumFractionDigits: 0 }).format(Math.round(value))
  return lang === 'es' ? `$${digits}` : `COP ${digits}`
}

export function formatNumber(value: number, lang: Locale, fraction = 0): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[lang], { maximumFractionDigits: fraction }).format(value)
}

export function formatList(items: readonly string[], lang: Locale, type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(NUMBER_LOCALE[lang], { type }).format(items)
}

export function slotLabel(id: string, lang: Locale): string {
  const slot = pymeSlot(id)
  if (!slot) return id
  return lang === 'es' ? `de ${slot.from} a ${slot.to}` : `from ${slot.from} to ${slot.to}`
}
