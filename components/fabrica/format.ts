import { dayMonth, ENGINEERING_TIME_ZONE } from '@/components/engineering/format'
import type { Locale } from '@/lib/i18n/config'

export function shortDateTime(iso: string, lang: Locale): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const time = new Intl.DateTimeFormat(lang === 'es' ? 'es-CO' : 'en-US', { hour: 'numeric', minute: '2-digit', timeZone: ENGINEERING_TIME_ZONE }).format(date)
  return `${dayMonth(iso, lang)}, ${time}`
}
